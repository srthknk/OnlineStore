import prisma from '@/lib/prisma'
import { auth } from '@clerk/nextjs/server'
import { restoreOrderInventory } from '@/lib/order-inventory'

export async function POST(req) {
    try {
        const { userId } = await auth()
        
        if (!userId) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { orderId, reason, description, cancelledBy } = await req.json()

        if (!orderId || !reason || !description) {
            return Response.json(
                { error: 'Missing required fields' },
                { status: 400 }
            )
        }

        // Get order and verify seller owns the store
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: {
                user: true,
                store: true,
                orderItems: { include: { product: true } },
                address: true
            }
        })

        if (!order) {
            return Response.json({ error: 'Order not found' }, { status: 404 })
        }

        // Verify seller owns the store
        const store = await prisma.store.findUnique({
            where: { id: order.storeId }
        })

        if (!store || store.userId !== userId) {
            return Response.json({ error: 'Unauthorized' }, { status: 403 })
        }

        // Check if order can be cancelled (only if not already delivered or cancelled)
        if (['DELIVERED', 'CANCELLED'].includes(order.status)) {
            return Response.json(
                { error: `Cannot cancel order with status: ${order.status}` },
                { status: 400 }
            )
        }

        // Cancel the order
        const updatedOrder = await prisma.$transaction(async (transaction) => {
            await transaction.order.update({
                where: { id: orderId },
                data: {
                    status: 'CANCELLED',
                    isCancelled: true,
                    cancellationReason: reason,
                    cancellationDescription: description,
                    cancelledBy: cancelledBy,
                    cancelledAt: new Date()
                }
            })
            await restoreOrderInventory(transaction, orderId)
            return transaction.order.findUnique({
                where: { id: orderId },
                include: {
                    user: true,
                    store: true,
                    orderItems: { include: { product: true } },
                    address: true
                }
            })
        })

        return Response.json(
            {
                success: true,
                message: 'Order cancelled successfully',
                order: updatedOrder
            },
            { status: 200 }
        )
    } catch (error) {
        console.error('Seller cancel order error:', error)
        return Response.json(
            { error: error.message || 'Failed to cancel order' },
            { status: 500 }
        )
    }
}
