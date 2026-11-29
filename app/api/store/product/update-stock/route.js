import prisma from "@/lib/prisma"
import authSeller from "@/middlewares/authSeller"
import { getAuth } from "@clerk/nextjs/server"
import { NextResponse } from "next/server"

export async function POST(request) {
    try {
        const { userId } = getAuth(request)
        const storeId = await authSeller(userId)

        if (!storeId) {
            return NextResponse.json({ error: "not authorized" }, { status: 401 })
        }

        const { productId, stockData } = await request.json()
        if (!productId || !stockData || typeof stockData !== "object" || Array.isArray(stockData)) {
            return NextResponse.json({ error: "missing required fields" }, { status: 400 })
        }

        const product = await prisma.product.findUnique({
            where: { id: productId },
            include: { productVariants: { where: { isActive: true } } }
        })

        if (!product || product.storeId !== storeId) {
            return NextResponse.json({ error: "not authorized" }, { status: 401 })
        }
        if (product.productVariants.length === 0) {
            return NextResponse.json({ error: "Product has no inventory variants" }, { status: 400 })
        }

        const variantIds = new Set(product.productVariants.map((variant) => variant.id))
        const entries = Object.entries(stockData)
        if (entries.length !== variantIds.size || entries.some(([id]) => !variantIds.has(id))) {
            return NextResponse.json({ error: "Stock data must include each product variant" }, { status: 400 })
        }
        if (entries.some(([, units]) => !Number.isInteger(Number(units)) || Number(units) < 0)) {
            return NextResponse.json({ error: "Stock must be a non-negative whole number" }, { status: 400 })
        }

        const totalUnits = entries.reduce((sum, [, units]) => sum + Number(units), 0)
        const updatedProduct = await prisma.$transaction(async (transaction) => {
            for (const [id, units] of entries) {
                await transaction.productVariant.update({
                    where: { id },
                    data: {
                        availableUnits: Number(units),
                        totalUnits: Number(units)
                    }
                })
            }

            return transaction.product.update({
                where: { id: productId },
                data: { totalUnits, inStock: totalUnits > 0 },
                include: { productVariants: { where: { isActive: true } } }
            })
        })

        return NextResponse.json({ message: "Stock updated successfully", updatedProduct })
    } catch (error) {
        console.error("[Store stock API] Failed to update stock:", error)
        return NextResponse.json({ error: error.message || "Failed to update stock" }, { status: 400 })
    }
}
