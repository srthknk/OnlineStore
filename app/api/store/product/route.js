import imagekit from "@/configs/imageKit"
import prisma from "@/lib/prisma"
import authSeller from "@/middlewares/authSeller"
import {getAuth} from "@clerk/nextjs/server"
import { NextResponse } from "next/server";

const parseVariants = (value) => {
    let variants
    try {
        variants = JSON.parse(value || "[]")
    } catch {
        throw new Error("Invalid product variants")
    }

    if (!Array.isArray(variants) || variants.length === 0) {
        throw new Error("Add at least one size or color variant")
    }

    const seen = new Set()
    return variants.map((variant) => {
        const normalized = {
            id: variant.id && !String(variant.id).startsWith("new-") ? String(variant.id) : null,
            sku: String(variant.sku || "").trim() || null,
            size: String(variant.size || "").trim() || null,
            color: String(variant.color || "").trim() || null,
            material: String(variant.material || "").trim() || null,
            fit: String(variant.fit || "").trim() || null,
            style: String(variant.style || "").trim() || null,
            attributes: variant.attributes && typeof variant.attributes === "object" ? variant.attributes : {},
            price: variant.price === "" || variant.price == null ? null : Number(variant.price),
            mrp: variant.mrp === "" || variant.mrp == null ? null : Number(variant.mrp),
            totalUnits: Number(variant.totalUnits),
            availableUnits: Number(variant.availableUnits ?? variant.totalUnits)
        }

        if (!normalized.size && !normalized.color) {
            throw new Error("Each variant must include a size or color")
        }
        if (!Number.isInteger(normalized.totalUnits) || normalized.totalUnits < 0 ||
            !Number.isInteger(normalized.availableUnits) || normalized.availableUnits < 0 ||
            normalized.availableUnits > normalized.totalUnits) {
            throw new Error("Variant stock must be a non-negative whole number")
        }
        if ((normalized.price != null && (!Number.isFinite(normalized.price) || normalized.price <= 0)) ||
            (normalized.mrp != null && (!Number.isFinite(normalized.mrp) || normalized.mrp <= 0))) {
            throw new Error("Variant prices must be greater than zero")
        }

        const signature = [normalized.size, normalized.color, normalized.material, normalized.fit, normalized.style]
            .map((field) => (field || "").toLowerCase())
            .join("|")
        if (seen.has(signature)) {
            throw new Error("Variant combinations must be unique")
        }
        seen.add(signature)
        return normalized
    })
}

// Add a new product
export async function POST(request){
    try {
        const { userId } = getAuth(request)
        const storeId = await authSeller(userId)

        if(!storeId){
            return NextResponse.json({error: 'not authorized'}, { status: 401 } )
        }
        // Get the data from the form
        const formData = await request.formData()
        const name = formData.get("name")
        const description = formData.get("description")
        const mrp =  Number(formData.get("mrp"))
        const price = Number(formData.get("price"))
        const category = formData.get("category")
        const images = formData.getAll("images")
        const imageUrls = formData.get("imageUrls") ? JSON.parse(formData.get("imageUrls")) : []
        const variantsData = parseVariants(formData.get("variantsData"))
        const brand = String(formData.get("brand") || "").trim() || null
        const gender = String(formData.get("gender") || "").trim() || null
        const fabric = String(formData.get("fabric") || "").trim() || null
        const material = String(formData.get("material") || "").trim() || null
        const fit = String(formData.get("fit") || "").trim() || null
        const occasion = String(formData.get("occasion") || "").trim() || null
        const careInstructions = String(formData.get("careInstructions") || "").trim() || null
        const countryOfOrigin = String(formData.get("countryOfOrigin") || "India").trim()

        if(!name || !description || !mrp || !price || !category || !Number.isFinite(mrp) || !Number.isFinite(price) || mrp < price || price <= 0){
            return NextResponse.json({error: 'missing product details'}, { status: 400 } )
        }

        if(images.length < 1 && imageUrls.length < 1){
            return NextResponse.json({error: 'must provide at least one image (file or URL)'}, { status: 400 } )
        }

        // Handle Images - combine uploaded files and URLs
        let imagesUrl = [...imageUrls]

        // Upload file-based images to ImageKit
        if(images.length > 0) {
            const uploadedImages = await Promise.all(images.map(async (image) => {
                try {
                    const buffer = Buffer.from(await image.arrayBuffer());
                    const response = await imagekit.upload({
                        file: buffer,
                        fileName: image.name,
                        folder: "products",
                    })
                    // Use the direct URL from ImageKit response with transformations as query params
                    const imageUrl = response.url || `${process.env.IMAGEKIT_URL_ENDPOINT}${response.filePath}`
                    // Add transformations as query parameters
                    const urlWithTransforms = `${imageUrl}?tr=q-auto,f-webp,w-1024`
                    return urlWithTransforms
                } catch (error) {
                    console.error('Error uploading image to ImageKit:', error)
                    throw new Error(`Failed to upload image: ${error.message}`)
                }
            }))
            imagesUrl = [...imagesUrl, ...uploadedImages]
        }

        const totalUnits = variantsData.reduce((sum, variant) => sum + variant.availableUnits, 0)

        const product = await prisma.product.create({
             data: {
                name: String(name).trim(),
                description: String(description).trim(),
                mrp,
                price,
                category: String(category).trim(),
                brand,
                gender,
                fabric,
                material,
                fit,
                occasion,
                careInstructions,
                countryOfOrigin,
                images: imagesUrl,
                storeId,
                totalUnits,
                inStock: totalUnits > 0,
                productVariants: {
                    create: variantsData.map(({ id, ...variant }) => variant)
                }
             }
        })

         return NextResponse.json({message: "Product added successfully", productId: product.id})

    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.code || error.message }, { status: 400 })
    }
}

// Get all products for a seller
export async function GET(request){
    try {
        const { userId } = getAuth(request)
        const storeId = await authSeller(userId)

        if(!storeId){
            return NextResponse.json({error: 'not authorized'}, { status: 401 } )
        }
        const products = await prisma.product.findMany({ 
            where: { storeId },
            include: {
                productVariants: { where: { isActive: true } }
            }
        })

        return NextResponse.json({products})
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.code || error.message }, { status: 400 })
    }
}

// Update a product
export async function PUT(request){
    try {
        const { userId } = getAuth(request)
        const storeId = await authSeller(userId)

        if(!storeId){
            return NextResponse.json({error: 'not authorized'}, { status: 401 } )
        }

        const formData = await request.formData()
        const productId = formData.get("productId")
        const name = formData.get("name")
        const description = formData.get("description")
        const mrp = Number(formData.get("mrp"))
        const price = Number(formData.get("price"))
        const category = formData.get("category")
        const brand = String(formData.get("brand") || "").trim() || null
        const gender = String(formData.get("gender") || "").trim() || null
        const fabric = String(formData.get("fabric") || "").trim() || null
        const material = String(formData.get("material") || "").trim() || null
        const fit = String(formData.get("fit") || "").trim() || null
        const occasion = String(formData.get("occasion") || "").trim() || null
        const careInstructions = String(formData.get("careInstructions") || "").trim() || null
        const countryOfOrigin = String(formData.get("countryOfOrigin") || "India").trim()
        const newImages = formData.getAll("newImages")
        const imageUrls = formData.get("imageUrls") ? JSON.parse(formData.get("imageUrls")) : []
        const variants = parseVariants(formData.get("variants"))

        if(!productId || !name || !description || !mrp || !price || !category || !Number.isFinite(mrp) || !Number.isFinite(price) || mrp < price || price <= 0){
            return NextResponse.json({error: 'missing product details'}, { status: 400 } )
        }

        // Check if product belongs to this seller
        const product = await prisma.product.findUnique({ where: { id: productId } })
        if(!product || product.storeId !== storeId){
            return NextResponse.json({error: 'not authorized'}, { status: 401 } )
        }

        // Handle images: start with URL images, then add uploaded images
        let imagesUrl = [...imageUrls]
        
        // Upload new file-based images if provided
        if(newImages.length > 0){
            const uploadedImages = await Promise.all(newImages.map(async (image) => {
                try {
                    const buffer = Buffer.from(await image.arrayBuffer());
                    const response = await imagekit.upload({
                        file: buffer,
                        fileName: image.name,
                        folder: "products",
                    })
                    // Use the direct URL from ImageKit response with transformations as query params
                    const imageUrl = response.url || `${process.env.IMAGEKIT_URL_ENDPOINT}${response.filePath}`
                    // Add transformations as query parameters
                    const urlWithTransforms = `${imageUrl}?tr=q-auto,f-webp,w-1024`
                    return urlWithTransforms
                } catch (error) {
                    console.error('Error uploading image to ImageKit:', error)
                    throw new Error(`Failed to upload image: ${error.message}`)
                }
            }))
            imagesUrl = [...imagesUrl, ...uploadedImages]
        }

        // If no new images provided, keep existing images
        if(imagesUrl.length === 0) {
            imagesUrl = product.images
        }

        const currentVariants = await prisma.productVariant.findMany({
            where: { productId, isActive: true },
            select: { id: true }
        })
        const currentVariantIds = new Set(currentVariants.map((variant) => variant.id))
        if (variants.some((variant) => variant.id && !currentVariantIds.has(variant.id))) {
            return NextResponse.json({ error: "Variant does not belong to this product" }, { status: 400 })
        }

        const totalUnits = variants.reduce((sum, variant) => sum + variant.availableUnits, 0)
        const retainedVariantIds = variants.filter((variant) => variant.id).map((variant) => variant.id)
        const updatedProduct = await prisma.$transaction(async (transaction) => {
            for (const { id, ...variant } of variants) {
                if (id) {
                    await transaction.productVariant.update({
                        where: { id },
                        data: variant
                    })
                } else {
                    await transaction.productVariant.create({
                        data: { ...variant, productId }
                    })
                }
            }

            await transaction.productVariant.updateMany({
                where: {
                    productId,
                    isActive: true,
                    ...(retainedVariantIds.length > 0 ? { id: { notIn: retainedVariantIds } } : {})
                },
                data: { isActive: false }
            })

            return transaction.product.update({
                where: { id: productId },
                data: {
                    name: String(name).trim(),
                    description: String(description).trim(),
                    mrp,
                    price,
                    category: String(category).trim(),
                    brand,
                    gender,
                    fabric,
                    material,
                    fit,
                    occasion,
                    careInstructions,
                    countryOfOrigin,
                    images: imagesUrl,
                    totalUnits,
                    inStock: totalUnits > 0,
                    isArchived: false
                },
                include: { productVariants: { where: { isActive: true } } }
            })
        })

        return NextResponse.json({message: "Product updated successfully", updatedProduct})
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.code || error.message }, { status: 400 })
    }
}

// Delete a product
export async function DELETE(request){
    try {
        const { userId } = getAuth(request)
        const storeId = await authSeller(userId)

        if(!storeId){
            return NextResponse.json({error: 'not authorized'}, { status: 401 } )
        }

        const { searchParams } = new URL(request.url)
        const productId = searchParams.get("productId")

        if(!productId){
            return NextResponse.json({error: 'product id required'}, { status: 400 } )
        }

        // Check if product belongs to this seller
        const product = await prisma.product.findUnique({ where: { id: productId } })
        if(!product || product.storeId !== storeId){
            return NextResponse.json({error: 'not authorized'}, { status: 401 } )
        }

        await prisma.product.update({
            where: { id: productId },
            data: { isArchived: true, inStock: false }
        })

        return NextResponse.json({message: "Product archived successfully"})
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: error.code || error.message }, { status: 400 })
    }
}