import prisma from "@/lib/prisma";
import authAdmin from "@/middlewares/authAdmin";
import { getAuth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// Get settings
export async function GET(request) {
    try {
        const settings = await prisma.settings.findUnique({
            where: { id: "default" }
        })

        if (!settings) {
            // Create default settings if they don't exist
            const newSettings = await prisma.settings.create({
                data: {
                    id: "default",
                    storeName: "gocart",
                    bannerImage1: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200",
                    bannerImage2: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1200",
                    bannerImage3: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1200",
                    bannerTitle1: "New Season Styles",
                    bannerTitle2: "Indian Ethnic Wear",
                    bannerTitle3: "Everyday Favorites",
                    featureCardTitle1: "Timeless Indian Ethnic Wear",
                    featureCardDesc1: "Sarees, kurtas, suits and festive styles",
                    featureCardButton1: "Shop Now",
                    featureCardLink1: "/shop?category=Ethnic%20Wear",
                    featureCardTitle2: "New Season, New Style",
                    featureCardDesc2: "Discover dresses, tops and everyday favorites",
                    featureCardButton2: "Explore",
                    featureCardLink2: "/shop?category=Dresses",
                    featureCardTitle3: "Style for Every Generation",
                    featureCardDesc3: "Comfortable everyday and occasion wear for kids",
                    featureCardButton3: "Shop Kids",
                    featureCardLink3: "/shop?category=Kids%27%20Clothing",
                    email: "contact@example.com",
                    phone: "",
                    address: "India"
                }
            })
            return NextResponse.json(newSettings)
        }

        return NextResponse.json(settings)
    } catch (error) {
        console.error('Settings API Error:', error);
        return NextResponse.json(
            { error: "Failed to fetch store settings" },
            { status: 500 }
        )
    }
}

// Update settings
export async function POST(request) {
    try {
        const { userId } = getAuth(request)
        const isAdmin = await authAdmin(userId)

        if (!isAdmin) {
            return NextResponse.json({ error: 'not authorized' }, { status: 401 })
        }

        const body = await request.json()
        console.log('Request body received:', JSON.stringify(body, null, 2))
        
        const { 
            storeName = "gocart",
            bannerImage1 = "", 
            bannerImage2 = "", 
            bannerImage3 = "", 
            bannerImage4 = "", 
            bannerImage5 = "",
            bannerTitle1 = "New Season Styles",
            bannerTitle2 = "Indian Ethnic Wear",
            bannerTitle3 = "Everyday Favorites",
            bannerTitle4 = "", 
            bannerTitle5 = "",
            bannerLink1 = "/shop", 
            bannerLink2 = "/shop", 
            bannerLink3 = "/shop", 
            bannerLink4 = "/shop", 
            bannerLink5 = "/shop",
            featureCardTitle1 = "Timeless Indian Ethnic Wear",
            featureCardDesc1 = "Sarees, kurtas, suits and festive styles",
            featureCardButton1 = "Shop Now",
            featureCardLink1 = "/shop?category=Ethnic%20Wear",
            featureCardTitle2 = "New Season, New Style",
            featureCardDesc2 = "Discover dresses, tops and everyday favorites",
            featureCardButton2 = "Explore",
            featureCardLink2 = "/shop?category=Dresses",
            featureCardTitle3 = "Style for Every Generation",
            featureCardDesc3 = "Comfortable everyday and occasion wear for kids",
            featureCardButton3 = "Shop Kids",
            featureCardLink3 = "/shop?category=Kids%27%20Clothing",
            featureCardImage1 = "", 
            featureCardImage2 = "", 
            featureCardImage3 = "",
            email = "contact@example.com", 
            phone = "",
            address = "India",
            facebookUrl = "https://www.facebook.com", 
            instagramUrl = "https://www.instagram.com", 
            twitterUrl = "https://twitter.com", 
            linkedinUrl = "https://www.linkedin.com", 
            whatsappLink = "https://wa.me/"
        } = body

        const settings = await prisma.settings.upsert({
            where: { id: "default" },
            update: {
                ...(storeName !== undefined && { storeName }),
                ...(bannerImage1 !== undefined && { bannerImage1 }),
                ...(bannerImage2 !== undefined && { bannerImage2 }),
                ...(bannerImage3 !== undefined && { bannerImage3 }),
                ...(bannerImage4 !== undefined && { bannerImage4 }),
                ...(bannerImage5 !== undefined && { bannerImage5 }),
                ...(bannerTitle1 !== undefined && { bannerTitle1 }),
                ...(bannerTitle2 !== undefined && { bannerTitle2 }),
                ...(bannerTitle3 !== undefined && { bannerTitle3 }),
                ...(bannerTitle4 !== undefined && { bannerTitle4 }),
                ...(bannerTitle5 !== undefined && { bannerTitle5 }),
                ...(bannerLink1 !== undefined && { bannerLink1 }),
                ...(bannerLink2 !== undefined && { bannerLink2 }),
                ...(bannerLink3 !== undefined && { bannerLink3 }),
                ...(bannerLink4 !== undefined && { bannerLink4 }),
                ...(bannerLink5 !== undefined && { bannerLink5 }),
                ...(featureCardTitle1 !== undefined && { featureCardTitle1 }),
                ...(featureCardDesc1 !== undefined && { featureCardDesc1 }),
                ...(featureCardButton1 !== undefined && { featureCardButton1 }),
                ...(featureCardLink1 !== undefined && { featureCardLink1 }),
                ...(featureCardTitle2 !== undefined && { featureCardTitle2 }),
                ...(featureCardDesc2 !== undefined && { featureCardDesc2 }),
                ...(featureCardButton2 !== undefined && { featureCardButton2 }),
                ...(featureCardLink2 !== undefined && { featureCardLink2 }),
                ...(featureCardTitle3 !== undefined && { featureCardTitle3 }),
                ...(featureCardDesc3 !== undefined && { featureCardDesc3 }),
                ...(featureCardButton3 !== undefined && { featureCardButton3 }),
                ...(featureCardLink3 !== undefined && { featureCardLink3 }),
                ...(featureCardImage1 !== undefined && { featureCardImage1 }),
                ...(featureCardImage2 !== undefined && { featureCardImage2 }),
                ...(featureCardImage3 !== undefined && { featureCardImage3 }),
                ...(email !== undefined && { email }),
                ...(phone !== undefined && { phone }),
                ...(address !== undefined && { address }),
                ...(facebookUrl !== undefined && { facebookUrl }),
                ...(instagramUrl !== undefined && { instagramUrl }),
                ...(twitterUrl !== undefined && { twitterUrl }),
                ...(linkedinUrl !== undefined && { linkedinUrl }),
                ...(whatsappLink !== undefined && { whatsappLink })
            },
            create: {
                id: "default",
                storeName: storeName || "",
                bannerImage1: bannerImage1 || "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200",
                bannerImage2: bannerImage2 || "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1200",
                bannerImage3: bannerImage3 || "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1200",
                bannerImage4: bannerImage4 || "",
                bannerImage5: bannerImage5 || "",
                bannerTitle1: bannerTitle1 || "New Season Styles",
                bannerTitle2: bannerTitle2 || "Indian Ethnic Wear",
                bannerTitle3: bannerTitle3 || "Everyday Favorites",
                bannerTitle4: bannerTitle4 || "",
                bannerTitle5: bannerTitle5 || "",
                bannerLink1: bannerLink1 || "/shop",
                bannerLink2: bannerLink2 || "/shop",
                bannerLink3: bannerLink3 || "/shop",
                bannerLink4: bannerLink4 || "/shop",
                bannerLink5: bannerLink5 || "/shop",
                featureCardTitle1: featureCardTitle1 || "Timeless Indian Ethnic Wear",
                featureCardDesc1: featureCardDesc1 || "Sarees, kurtas, suits and festive styles",
                featureCardButton1: featureCardButton1 || "Shop Now",
                featureCardLink1: featureCardLink1 || "/shop?category=Ethnic%20Wear",
                featureCardTitle2: featureCardTitle2 || "New Season, New Style",
                featureCardDesc2: featureCardDesc2 || "Discover dresses, tops and everyday favorites",
                featureCardButton2: featureCardButton2 || "Explore",
                featureCardLink2: featureCardLink2 || "/shop?category=Dresses",
                featureCardTitle3: featureCardTitle3 || "Style for Every Generation",
                featureCardDesc3: featureCardDesc3 || "Comfortable everyday and occasion wear for kids",
                featureCardButton3: featureCardButton3 || "Shop Kids",
                featureCardLink3: featureCardLink3 || "/shop?category=Kids%27%20Clothing",
                featureCardImage1: featureCardImage1 || "",
                featureCardImage2: featureCardImage2 || "",
                featureCardImage3: featureCardImage3 || "",
                email: email || "contact@example.com",
                phone: phone || "",
                address: address || "India",
                facebookUrl: facebookUrl || "https://www.facebook.com",
                instagramUrl: instagramUrl || "https://www.instagram.com",
                twitterUrl: twitterUrl || "https://twitter.com",
                linkedinUrl: linkedinUrl || "https://www.linkedin.com",
                whatsappLink: whatsappLink || "https://wa.me/"
            }
        })

        return NextResponse.json({ message: "Settings updated", settings })
    } catch (error) {
        console.error('Settings Update Error:', error);
        console.error('Error Details:', {
            message: error.message,
            code: error.code,
            meta: error.meta
        });
        return NextResponse.json({ 
            error: error.message,
            details: error.meta || error.code
        }, { status: 400 })
    }
}
