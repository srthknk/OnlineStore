import prisma from '@/lib/prisma'
import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

// Seed default categories on first request
async function seedDefaultCategories() {
    try {
        const count = await prisma.heroCategory.count()
        if (count === 0) {
            const defaults = [
                { title: 'Sarees', image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=500', displayOrder: 1 },
                { title: 'Kurtis & Kurtas', image: 'https://images.unsplash.com/photo-1583391733956-6c78276477e3?w=500', displayOrder: 2 },
                { title: 'Lehengas', image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=500', displayOrder: 3 },
                { title: 'Ethnic Wear', image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=500', displayOrder: 4 },
                { title: 'Dresses', image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=500', displayOrder: 5 },
                { title: 'Shirts', image: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=500', displayOrder: 6 },
                { title: 'Jeans & Trousers', image: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=500', displayOrder: 7 },
                { title: "Kids' Clothing", image: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=500', displayOrder: 8 },
                { title: 'Footwear', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500', displayOrder: 9 },
                { title: 'Accessories', image: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=500', displayOrder: 10 }
            ]

            for (const cat of defaults) {
                await prisma.heroCategory.create({ data: cat })
            }
            console.log('[Hero Categories] ✅ Seeded default categories')
        }
    } catch (error) {
        console.error('[Hero Categories] Error seeding:', error)
    }
}

// GET - Fetch all hero categories
export async function GET(request) {
    try {
        await seedDefaultCategories()

        const categories = await prisma.heroCategory.findMany({
            where: { isActive: true },
            orderBy: { displayOrder: 'asc' }
        })

        return NextResponse.json({
            success: true,
            categories
        })
    } catch (error) {
        console.error('[Hero Categories API] Error:', error)
        return NextResponse.json(
            { success: false, message: 'Failed to fetch categories', error: error.message },
            { status: 500 }
        )
    }
}

// POST - Add new category (auth required)
export async function POST(request) {
    try {
        const { userId } = await auth()
        if (!userId) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            )
        }

        const data = await request.json()
        const { title, image, redirectUrl } = data

        if (!title?.trim()) {
            return NextResponse.json(
                { success: false, message: 'Title is required' },
                { status: 400 }
            )
        }

        // Get max displayOrder
        const maxOrder = await prisma.heroCategory.aggregate({
            _max: { displayOrder: true }
        })

        const newCategory = await prisma.heroCategory.create({
            data: {
                title: title.trim(),
                image: image || '',
                redirectUrl: redirectUrl || `/shop?category=${encodeURIComponent(title.trim())}`,
                displayOrder: (maxOrder._max.displayOrder || 0) + 1
            }
        })

        console.log('[Hero Categories API] ✅ Category created:', newCategory.title)
        return NextResponse.json({
            success: true,
            message: 'Category added successfully',
            category: newCategory
        })
    } catch (error) {
        console.error('[Hero Categories API] POST Error:', error)
        return NextResponse.json(
            { success: false, message: 'Failed to add category', error: error.message },
            { status: 500 }
        )
    }
}

// PUT - Update existing category (auth required)
export async function PUT(request) {
    try {
        const { userId } = await auth()
        if (!userId) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            )
        }

        const data = await request.json()
        const { id, title, image, redirectUrl, displayOrder } = data

        if (!id) {
            return NextResponse.json(
                { success: false, message: 'Category ID is required' },
                { status: 400 }
            )
        }

        // Verify category exists
        const existing = await prisma.heroCategory.findUnique({ where: { id } })
        if (!existing) {
            return NextResponse.json(
                { success: false, message: 'Category not found' },
                { status: 404 }
            )
        }

        const updated = await prisma.heroCategory.update({
            where: { id },
            data: {
                ...(title && { title: title.trim() }),
                ...(image !== undefined && { image }),
                ...(redirectUrl !== undefined && { redirectUrl }),
                ...(displayOrder !== undefined && { displayOrder })
            }
        })

        console.log('[Hero Categories API] ✅ Category updated:', updated.title)
        return NextResponse.json({
            success: true,
            message: 'Category updated successfully',
            category: updated
        })
    } catch (error) {
        console.error('[Hero Categories API] PUT Error:', error)
        return NextResponse.json(
            { success: false, message: 'Failed to update category', error: error.message },
            { status: 500 }
        )
    }
}

// DELETE - Remove category (auth required)
export async function DELETE(request) {
    try {
        const { userId } = await auth()
        if (!userId) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            )
        }

        const data = await request.json()
        const { id } = data

        if (!id) {
            return NextResponse.json(
                { success: false, message: 'Category ID is required' },
                { status: 400 }
            )
        }

        const deleted = await prisma.heroCategory.delete({ where: { id } })

        console.log('[Hero Categories API] ✅ Category deleted:', deleted.title)
        return NextResponse.json({
            success: true,
            message: 'Category deleted successfully'
        })
    } catch (error) {
        console.error('[Hero Categories API] DELETE Error:', error)
        return NextResponse.json(
            { success: false, message: 'Failed to delete category', error: error.message },
            { status: 500 }
        )
    }
}
