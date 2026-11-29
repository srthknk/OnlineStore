import { createRazorpayOrder, verifyPaymentSignature } from '@/configs/razorpay'
import prisma from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { getAuth } from '@clerk/nextjs/server'
import { formatVariantLabel, getVariantPrice } from '@/lib/apparel'
import { deductOrderInventory } from '@/lib/order-inventory'

// POST: Create Razorpay order
export async function POST(request) {
    try {
        const { userId } = getAuth(request)
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { cartItems, addressId, storeId, coupon, deliveryCharges = 0 } = await request.json()

        if (!Array.isArray(cartItems) || cartItems.length === 0 || !addressId || !storeId) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
        }

        const orderItems = []
        for (const item of cartItems) {
            const productId = item.productId || item.id
            const product = await prisma.product.findUnique({
                where: { id: productId },
                include: { productVariants: { where: { isActive: true } } }
            })
            const variant = product?.productVariants.find((candidate) => candidate.id === item.selectedVariant)
            const quantity = Number(item.quantity)

            if (!product || product.isArchived || product.storeId !== storeId || !variant) {
                return NextResponse.json({ error: 'A product option in your cart is no longer available' }, { status: 409 })
            }
            if (!Number.isInteger(quantity) || quantity < 1 || variant.availableUnits < quantity) {
                return NextResponse.json({ error: 'The selected size or color is out of stock' }, { status: 409 })
            }

            orderItems.push({
                productId: product.id,
                quantity,
                price: getVariantPrice(product, variant),
                selectedVariant: variant.id,
                variantLabel: formatVariantLabel(variant) || 'One Size',
                variantAttributes: {
                    size: variant.size,
                    color: variant.color,
                    material: variant.material,
                    fit: variant.fit,
                    style: variant.style,
                    ...variant.attributes
                }
            })
        }

        const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
        const discount = Math.min(100, Math.max(0, Number(coupon?.discount) || 0))
        const charges = Math.max(0, Number(deliveryCharges) || 0)
        const total = Math.round((subtotal * (1 - discount / 100) + charges) * 100) / 100
        if (total <= 0) {
            return NextResponse.json({ error: 'Order total must be greater than zero' }, { status: 400 })
        }

        // Create Razorpay order
        const razorpayOrder = await createRazorpayOrder(total, {
            userId,
            storeId,
            addressId
        })

        // Create database order record (PENDING status)
        const order = await prisma.order.create({
            data: {
                total,
                userId,
                storeId,
                addressId,
                paymentMethod: 'RAZORPAY_UPI', // Default, will be updated based on actual payment method
                paymentStatus: 'PENDING',
                razorpayOrderId: razorpayOrder.id,
                isCouponUsed: !!coupon,
                coupon: coupon || {},
                deliveryCharges: charges,
                orderItems: { create: orderItems }
            },
            include: {
                orderItems: true
            }
        })

        return NextResponse.json({
            success: true,
            razorpayOrderId: razorpayOrder.id,
            orderId: order.id,
            keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
        })
    } catch (error) {
        console.error('Payment creation error:', error)
        return NextResponse.json({ error: 'Failed to create payment' }, { status: 500 })
    }
}

// PUT: Verify and complete payment
export async function PUT(request) {
    try {
        const { userId } = getAuth(request)
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { razorpayOrderId, razorpayPaymentId, razorpaySignature, paymentMethod } = await request.json()

        if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
            return NextResponse.json({ error: 'Missing payment details' }, { status: 400 })
        }

        // Verify payment signature
        const isSignatureValid = verifyPaymentSignature(
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature
        )

        if (!isSignatureValid) {
            // Update order payment status to FAILED
            await prisma.order.updateMany({
                where: {
                    razorpayOrderId,
                    userId
                },
                data: {
                    paymentStatus: 'FAILED'
                }
            })
            return NextResponse.json({ error: 'Payment signature verification failed' }, { status: 400 })
        }

        // Update order with payment details
        const orderBeforeUpdate = await prisma.order.findFirst({
            where: { razorpayOrderId, userId }
        });
        if (!orderBeforeUpdate) {
            return NextResponse.json({ error: 'Order not found' }, { status: 404 })
        }

        const normalizedMethod = String(paymentMethod || 'RAZORPAY_UPI')
            .toUpperCase()
            .replace(/-/g, '_');
        if (!['RAZORPAY_UPI', 'RAZORPAY_CARD', 'RAZORPAY_WALLET'].includes(normalizedMethod)) {
            return NextResponse.json({ error: 'Invalid payment method' }, { status: 400 });
        }

        const order = await prisma.$transaction(async (transaction) => {
            await transaction.order.update({
                where: { id: orderBeforeUpdate.id },
                data: {
                    isPaid: true,
                    paymentStatus: 'SUCCESS',
                    razorpayPaymentId,
                    razorpaySignature,
                    paymentMethod: normalizedMethod
                }
            });
            await deductOrderInventory(transaction, orderBeforeUpdate.id);
            return transaction.order.findUnique({
                where: { id: orderBeforeUpdate.id },
                include: { orderItems: true, user: true, store: true, address: true }
            });
        })

        return NextResponse.json({
            success: true,
            message: 'Payment successful',
            order
        })
    } catch (error) {
        console.error('Payment verification error:', error)
        return NextResponse.json(
            { error: error.message || 'Payment verification failed' },
            { status: error.status || 500 }
        )
    }
}
