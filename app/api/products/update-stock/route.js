import prisma from "@/lib/prisma";
import { deductOrderInventory } from "@/lib/order-inventory";
import { getAuth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function POST(request) {
    try {
        const { userId } = getAuth(request);
        if (!userId) {
            return NextResponse.json({ error: "not authorized" }, { status: 401 });
        }

        const { orderId } = await request.json();
        if (!orderId) {
            return NextResponse.json({ error: "Order ID is required" }, { status: 400 });
        }

        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: { orderItems: true }
        });
        if (!order) {
            return NextResponse.json({ error: "Order not found" }, { status: 404 });
        }
        if (order.userId !== userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
        }
        if (order.isCancelled || order.status === "CANCELLED") {
            return NextResponse.json({ error: "Cannot deduct stock for a cancelled order" }, { status: 409 });
        }
        if (order.inventoryDeductedAt) {
            return NextResponse.json({ message: "Stock was already updated" });
        }

        const stockUpdated = await prisma.$transaction((transaction) =>
            deductOrderInventory(transaction, orderId)
        );
        return NextResponse.json({
            message: stockUpdated ? "Stock updated successfully" : "Stock was already updated"
        });
    } catch (error) {
        console.error("[Products stock API] Failed to update stock:", error);
        return NextResponse.json(
            { error: error.message || "Failed to update stock" },
            { status: error.status || 400 }
        );
    }
}
