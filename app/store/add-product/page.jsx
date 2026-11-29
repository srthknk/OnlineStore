'use client'
import { assets } from "@/assets/assets"
import { useAuth } from "@clerk/nextjs"
import axios from "axios"
import Image from "next/image"
import { useState } from "react"
import { toast } from "react-hot-toast"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faPlus, faTrash, faLink, faImage } from "@fortawesome/free-solid-svg-icons"
import { APPAREL_CATEGORIES, APPAREL_GENDERS } from "@/lib/apparel"

const EMPTY_PRODUCT_INFO = {
    name: "",
    description: "",
    mrp: 0,
    price: 0,
    category: "",
    brand: "",
    gender: "",
    fabric: "",
    material: "",
    fit: "",
    occasion: "",
    careInstructions: "",
    countryOfOrigin: "India"
}

export default function StoreAddProduct() {

    const [images, setImages] = useState({ 1: null, 2: null, 3: null, 4: null })
    const [imageUrls, setImageUrls] = useState({ 1: '', 2: '', 3: '', 4: '' })
    const [productInfo, setProductInfo] = useState(EMPTY_PRODUCT_INFO)
    const [productVariants, setProductVariants] = useState([])
    const [loading, setLoading] = useState(false)
    const [aiUsed, setAiUsed] = useState(false)

    const { getToken } = useAuth()

    const onChangeHandler = (e) => {
        const { name, value, type, checked } = e.target
        setProductInfo({ ...productInfo, [name]: type === 'checkbox' ? checked : value })
    }

    const addVariant = () => {
        setProductVariants([...productVariants, {
            sku: '', size: '', color: '', material: '', fit: '', style: '',
            price: '', mrp: '', totalUnits: 0, availableUnits: 0, attributes: {}
        }])
    }

    const updateVariant = (index, field, value) => {
        const updatedVariants = [...productVariants]
        const parsedValue = ['totalUnits', 'price', 'mrp'].includes(field) && value !== '' ? Number(value) : value
        updatedVariants[index] = { 
            ...updatedVariants[index], 
            [field]: parsedValue,
            ...(field === 'totalUnits' ? { availableUnits: Number(value) } : {})
        }
        setProductVariants(updatedVariants)
    }

    const removeVariant = (index) => {
        setProductVariants(productVariants.filter((_, i) => i !== index))
    }

    const handleImageUpload = async (key, file) => {
        setImages(prev => ({ ...prev, [key]: file }))

        if (key === "1" && file && !aiUsed) {
            const reader = new FileReader()
            reader.readAsDataURL(file)
            reader.onloadend = async () => {
                const base64String = reader.result.split(",")[1]
                const mimeType = file.type
                const token = await getToken()

                try {
                    await toast.promise(
                        axios.post(
                            "/api/store/ai",
                            { base64Image: base64String, mimeType },
                            { headers: { Authorization: `Bearer ${token}` } }
                        ),
                        {
                            loading: "Analyzing image with AI...",
                            success: (res) => {
                                console.log(res);
                                
                                const data = res.data
                                if (data.warning) {
                                    // Quota exceeded or service unavailable
                                    return data.error || "AI service temporarily unavailable. Fill details manually."
                                }
                                if (data.name && data.description) {
                                    setProductInfo(prev => ({
                                        ...prev,
                                        name: data.name,
                                        description: data.description
                                    }))
                                    setAiUsed(true)
                                    return "AI filled product info 🎉"
                                }
                                return "AI could not analyze the image"
                            },
                            error: (err) =>
                                err?.response?.data?.error || err.message
                        }
                    )
                } catch (error) {
                    console.error(error)
                }
            }
        }
    }

    const onSubmitHandler = async (e) => {
        e.preventDefault()
        try {
            const hasFileImages = Object.values(images).some(img => img !== null)
            const hasUrlImages = Object.values(imageUrls).some(url => url?.trim() !== '')
            
            if (!hasFileImages && !hasUrlImages) {
                return toast.error('Please upload or provide image URLs (at least one)')
            }

            if(productVariants.length === 0){
                return toast.error('Add at least one size or color variant')
            }

            if(productVariants.some(v => (!v.size && !v.color) || !Number.isInteger(v.totalUnits) || v.totalUnits < 0)){
                return toast.error('Each variant needs a size or color and a valid stock count')
            }

            setLoading(true)

            const formData = new FormData()
            formData.append('name', productInfo.name)
            formData.append('description', productInfo.description)
            formData.append('mrp', productInfo.mrp)
            formData.append('price', productInfo.price)
            formData.append('category', productInfo.category)
            for (const field of ['brand', 'gender', 'fabric', 'material', 'fit', 'occasion', 'careInstructions', 'countryOfOrigin']) {
                formData.append(field, productInfo[field])
            }
            
            // Add image URLs to formData
            const urlList = Object.values(imageUrls).filter(url => url?.trim() !== '')
            if(urlList.length > 0) {
                formData.append('imageUrls', JSON.stringify(urlList))
            }
            
            formData.append('variantsData', JSON.stringify(productVariants))

            Object.keys(images).forEach((key) => {
                images[key] && formData.append('images', images[key])
            })

            const token = await getToken()
            const { data } = await axios.post('/api/store/product', formData, { headers: { Authorization: `Bearer ${token}` } })
            toast.success(data.message)

            setProductInfo(EMPTY_PRODUCT_INFO)
            setImages({ 1: null, 2: null, 3: null, 4: null })
            setImageUrls({ 1: '', 2: '', 3: '', 4: '' })
            setProductVariants([])
            setAiUsed(false)
        } catch (error) {
            toast.error(error?.response?.data?.error || error.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={e => toast.promise(onSubmitHandler(e), { loading: "Adding Product..." })} className="text-slate-500 mb-28 p-4 md:p-0">
            <h1 className="text-2xl sm:text-2xl md:text-4xl font-semibold">Add New <span className="text-slate-800 font-medium">Products</span></h1>
            <p className="mt-8 md:mt-6 text-slate-700 font-medium text-sm md:text-base">Product Images</p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-3 mt-6 md:mt-4">
                {Object.keys(images).map((key) => (
                    <label key={key} htmlFor={`images${key}`} className="relative group">
                        <Image
                            width={300}
                            height={300}
                            className='h-28 md:h-24 w-full object-cover border-2 border-slate-200 rounded-lg cursor-pointer hover:border-slate-300 transition-colors'
                            src={imageUrls[key] ? imageUrls[key] : (images[key] ? URL.createObjectURL(images[key]) : assets.upload_area)}
                            alt=""
                        />
                        <div className="absolute inset-0 bg-black bg-opacity-50 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            <FontAwesomeIcon icon={faImage} className="text-white text-xl md:text-lg" />
                        </div>
                        <input
                            type="file"
                            accept='image/*'
                            id={`images${key}`}
                            onChange={e => handleImageUpload(key, e.target.files[0])}
                            hidden
                        />
                    </label>
                ))}
            </div>

            <div className="mt-6 md:mt-6 p-4 md:p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm md:text-xs font-medium text-slate-700 mb-4 md:mb-3"><FontAwesomeIcon icon={faLink} className="mr-2" />Or Add Image URLs</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-3">
                    {Object.keys(imageUrls).map((key) => (
                        <input
                            key={key}
                            type="url"
                            placeholder={`Image ${key} URL`}
                            value={imageUrls[key]}
                            onChange={(e) => setImageUrls({...imageUrls, [key]: e.target.value})}
                            className="p-3 md:p-2 px-3 md:px-3 outline-none border border-blue-200 rounded-lg focus:border-blue-400 focus:ring-2 focus:ring-blue-500 focus:ring-opacity-10 text-base md:text-xs"
                        />
                    ))}
                </div>
                <p className="text-xs md:text-xs text-slate-500 mt-3 md:mt-2">Tip: Paste image URLs from internet. Supported formats: jpg, png, webp</p>
            </div>

            <label className="flex flex-col gap-2 my-6 md:my-6">
                <span className="font-medium text-slate-700 text-sm md:text-sm">Product Name</span>
                <input type="text" name="name" onChange={onChangeHandler} value={productInfo.name} placeholder="Enter product name" className="w-full p-3 md:p-2.5 px-4 md:px-4 outline-none border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-green-500 focus:ring-opacity-10 transition-all text-base md:text-sm" required />
            </label>

            <label className="flex flex-col gap-2 my-6 md:my-6">
                <span className="font-medium text-slate-700 text-sm md:text-sm">Description</span>
                <textarea name="description" onChange={onChangeHandler} value={productInfo.description} placeholder="Enter product description" rows={5} className="w-full p-3 md:p-2.5 px-4 md:px-4 outline-none border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-green-500 focus:ring-opacity-10 transition-all resize-none text-base md:text-sm" required />
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                <label className="flex flex-col gap-2">
                    <span className="font-medium text-slate-700 text-sm md:text-sm">Actual Price (₹)</span>
                    <input type="number" name="mrp" onChange={onChangeHandler} value={productInfo.mrp} placeholder="0" className="w-full p-3 md:p-2.5 px-4 md:px-4 outline-none border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-green-500 focus:ring-opacity-10 transition-all text-base md:text-sm" required />
                </label>
                <label className="flex flex-col gap-2">
                    <span className="font-medium text-slate-700 text-sm md:text-sm">Offer Price (₹)</span>
                    <input type="number" name="price" onChange={onChangeHandler} value={productInfo.price} placeholder="0" className="w-full p-3 md:p-2.5 px-4 md:px-4 outline-none border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-green-500 focus:ring-opacity-10 transition-all text-base md:text-sm" required />
                </label>
            </div>

            <label className="flex flex-col gap-2 my-6 md:my-6">
                <span className="font-medium text-slate-700 text-sm md:text-sm">Category</span>
                <select onChange={e => setProductInfo({ ...productInfo, category: e.target.value })} value={productInfo.category} className="w-full p-3 md:p-2.5 px-4 md:px-4 outline-none border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-green-500 focus:ring-opacity-10 transition-all text-base md:text-sm" required>
                    <option value="">Select a category</option>
                    {APPAREL_CATEGORIES.map((category) => (
                        <option key={category} value={category}>{category}</option>
                    ))}
                </select>
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                {[
                    ["brand", "Brand"],
                    ["fabric", "Fabric"],
                    ["material", "Material"],
                    ["fit", "Fit"],
                    ["occasion", "Occasion"],
                    ["countryOfOrigin", "Country of Origin"]
                ].map(([field, label]) => (
                    <label key={field} className="flex flex-col gap-2">
                        <span className="font-medium text-slate-700 text-sm">{label}</span>
                        <input name={field} value={productInfo[field]} onChange={onChangeHandler}
                            placeholder={field === "countryOfOrigin" ? "India" : `Enter ${label.toLowerCase()}`}
                            className="w-full p-3 outline-none border border-slate-200 rounded-lg focus:border-slate-400 focus:ring-2 focus:ring-indigo-500/10" />
                    </label>
                ))}
                <label className="flex flex-col gap-2">
                    <span className="font-medium text-slate-700 text-sm">For</span>
                    <select name="gender" value={productInfo.gender} onChange={onChangeHandler}
                        className="w-full p-3 outline-none border border-slate-200 rounded-lg focus:border-slate-400">
                        <option value="">Select audience</option>
                        {APPAREL_GENDERS.map((gender) => <option key={gender} value={gender}>{gender}</option>)}
                    </select>
                </label>
                <label className="flex flex-col gap-2 md:col-span-2">
                    <span className="font-medium text-slate-700 text-sm">Care Instructions</span>
                    <textarea name="careInstructions" value={productInfo.careInstructions} onChange={onChangeHandler}
                        rows={2} placeholder="Washing and care instructions"
                        className="w-full p-3 outline-none border border-slate-200 rounded-lg focus:border-slate-400 resize-y" />
                </label>
            </div>

            <div className="my-8 p-4 md:p-5 border border-slate-200 bg-slate-50 rounded-lg">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4 gap-3">
                    <div>
                        <h3 className="font-semibold text-slate-800">Size, Color & Stock</h3>
                        <p className="text-sm text-slate-600 mt-1">Each option combination has independent inventory.</p>
                    </div>
                    <button type="button" onClick={addVariant}
                        className="flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-700 text-white px-4 py-2 rounded-lg">
                        <FontAwesomeIcon icon={faPlus} /> Add Variant
                    </button>
                </div>
                <div className="space-y-3">
                    {productVariants.map((variant, index) => (
                        <div key={index} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white p-3 rounded-lg border border-slate-200">
                            {[
                                ["size", "Size (e.g. M, 32, One Size)"],
                                ["color", "Color"],
                                ["material", "Material"],
                                ["fit", "Fit"],
                                ["style", "Style / Pattern"],
                                ["sku", "SKU (optional)"]
                            ].map(([field, label]) => (
                                <input key={field} value={variant[field]} onChange={(e) => updateVariant(index, field, e.target.value)}
                                    placeholder={label} aria-label={`Variant ${index + 1} ${label}`}
                                    className="w-full p-2.5 border border-slate-200 rounded-lg" />
                            ))}
                            <input type="number" min="0" value={variant.price} onChange={(e) => updateVariant(index, "price", e.target.value)}
                                placeholder="Variant price (optional)" aria-label={`Variant ${index + 1} price`}
                                className="w-full p-2.5 border border-slate-200 rounded-lg" />
                            <input type="number" min="0" value={variant.mrp} onChange={(e) => updateVariant(index, "mrp", e.target.value)}
                                placeholder="Variant MRP (optional)" aria-label={`Variant ${index + 1} MRP`}
                                className="w-full p-2.5 border border-slate-200 rounded-lg" />
                            <input type="number" min="0" value={variant.totalUnits} onChange={(e) => updateVariant(index, "totalUnits", e.target.value)}
                                placeholder="Available stock" aria-label={`Variant ${index + 1} available stock`}
                                className="w-full p-2.5 border border-slate-200 rounded-lg" required />
                            <button type="button" onClick={() => removeVariant(index)}
                                className="text-red-600 hover:bg-red-50 p-2 rounded-lg sm:col-span-2 lg:col-span-1" aria-label={`Remove variant ${index + 1}`}>
                                <FontAwesomeIcon icon={faTrash} /> Remove
                            </button>
                        </div>
                    ))}
                    {productVariants.length === 0 && <p className="text-sm text-slate-500">Add at least one size or color combination.</p>}
                </div>
            </div>

            <button disabled={loading} className="w-full md:w-auto bg-gradient-to-r from-emerald-700 to-emerald-900 text-white px-6 md:px-8 py-3 md:py-2.5 mt-8 md:mt-8 rounded-lg hover:shadow-lg active:scale-95 btn-animate transition-all duration-300 font-medium text-base md:text-base disabled:opacity-50 disabled:cursor-not-allowed">
                {loading ? "Adding..." : "Add Product"}
            </button>
        </form>
    )
}
