'use client'

import { addToCart } from "@/lib/features/cart/cartSlice";
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faStar, faTag, faCreditCard, faExclamationCircle, faGlobe, faRuler } from '@fortawesome/free-solid-svg-icons'
import { useRouter } from "next/navigation";
import { useState } from "react";
import Image from "next/image";
import Counter from "./Counter";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { formatVariantLabel, getVariantMrp, getVariantPrice } from "@/lib/apparel";

const ProductDetails = ({ product }) => {

    const productId = product.id;
    const currency = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || '₹';

    const cart = useSelector(state => state.cart.cartItems);
    const dispatch = useDispatch();

    const router = useRouter()

    const [mainImage, setMainImage] = useState(product.images[0]);
    const [selectedVariant, setSelectedVariant] = useState(
        product.productVariants?.find((variant) => variant.availableUnits > 0)?.id
            || product.productVariants?.[0]?.id
            || null
    );

    const variants = product.productVariants || [];
    const selectedVariantData = variants.find((variant) => variant.id === selectedVariant);
    const hasVariants = variants.length > 0;
    const isOutOfStock = !product.inStock || !selectedVariantData || selectedVariantData.availableUnits <= 0;
    const currentPrice = getVariantPrice(product, selectedVariantData);
    const currentMrp = getVariantMrp(product, selectedVariantData);

    const addToCartHandler = () => {
        if (hasVariants && !selectedVariant) {
            toast.error('Please select a variant')
            return
        }
        dispatch(addToCart({ productId, selectedVariant }))
    }

    const averageRating = product.rating.reduce((acc, item) => acc + item.rating, 0) / product.rating.length;
    
    return (
        <div className="flex max-lg:flex-col gap-12">
            <div className="flex max-sm:flex-col-reverse gap-3">
                <div className="flex sm:flex-col gap-3">
                    {product.images.map((image, index) => (
                        <div key={index} onClick={() => setMainImage(product.images[index])} className="bg-slate-100 flex items-center justify-center size-26 rounded-lg group cursor-pointer">
                            <Image 
                                src={image} 
                                className="group-hover:scale-103 group-active:scale-95 transition" 
                                alt={`Product image ${index + 1}`}
                                width={45} 
                                height={45}
                                loading="lazy"
                            />
                        </div>
                    ))}
                </div>
                <div className={`flex justify-center items-center h-100 sm:size-113 bg-slate-100 rounded-lg relative ${isOutOfStock ? 'opacity-60' : ''}`}>
                    <Image 
                        src={mainImage} 
                        alt={product.name}
                        width={250} 
                        height={250}
                        loading="lazy"
                        priority={false}
                    />
                    {isOutOfStock && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-lg">
                            <div className="text-center">
                                <p className="text-white font-bold text-lg">Out of Stock</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
            <div className="flex-1">
                <h1 className="text-3xl font-semibold text-slate-800">{product.name}</h1>
                <div className='flex items-center mt-2 gap-0.5'>
                    {Array(5).fill('').map((_, index) => (
                        <FontAwesomeIcon key={index} icon={faStar} className={`text-xs mt-0.5 ${averageRating >= index + 1 ? 'text-green-400' : 'text-gray-300'}`} />
                    ))}
                    <p className="text-sm ml-3 text-slate-500">{product.rating.length} Reviews</p>
                </div>

                {/* Out of Stock Alert */}
                {isOutOfStock && (
                    <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
                        <FontAwesomeIcon icon={faExclamationCircle} className="text-lg text-red-600" />
                        <p className="text-sm text-red-700 font-medium">This product is currently out of stock</p>
                    </div>
                )}

                <div className="flex items-start my-6 gap-3 text-2xl font-semibold text-slate-800">
                    <p>{currency}{currentPrice}</p>
                    {currentMrp > currentPrice && <p className="text-xl text-slate-500 line-through">{currency}{currentMrp}</p>}
                </div>
                {currentMrp > currentPrice && (
                    <div className="flex items-center gap-2 text-slate-500">
                        <FontAwesomeIcon icon={faTag} className="text-sm" />
                        <p>Save {((currentMrp - currentPrice) / currentMrp * 100).toFixed(0)}%</p>
                    </div>
                )}

                {/* Product Description */}
                {product.description && (
                    <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-lg">
                        <h3 className="text-sm font-semibold text-slate-800 mb-2">Product Description</h3>
                        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                            {product.description}
                        </p>
                    </div>
                )}

                {product.brand && <p className="mt-4 text-sm font-semibold text-slate-700">{product.brand}</p>}
                <div className="mt-5 grid grid-cols-2 gap-3 text-sm text-slate-600">
                    {[
                        ["Category", product.category],
                        ["For", product.gender],
                        ["Fabric", product.fabric],
                        ["Material", product.material],
                        ["Fit", product.fit],
                        ["Occasion", product.occasion],
                        ["Made in", product.countryOfOrigin]
                    ].filter(([, value]) => value).map(([label, value]) => (
                        <div key={label} className="rounded-lg bg-slate-50 p-3">
                            <span className="block text-xs text-slate-500">{label}</span>
                            <span className="font-medium text-slate-800">{value}</span>
                        </div>
                    ))}
                    {product.careInstructions && <p className="col-span-2 text-xs">Care: {product.careInstructions}</p>}
                </div>

                {/* Variant Selector for Products with Variants */}
                {hasVariants && (
                    <div className="mt-8 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg">
                        <label className="text-sm font-semibold text-slate-800 block mb-4 flex items-center gap-2">
                            <FontAwesomeIcon icon={faRuler} className="text-blue-600" />
                            Select size and color <span className="text-red-600">*</span>
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {product.productVariants.map((pv) => {
                                const isVariantOutOfStock = pv.availableUnits === 0;
                                const isLowStock = pv.availableUnits > 0 && pv.availableUnits <= 5;
                                const isSelected = selectedVariant === pv.id;
                                
                                return (
                                    <button
                                        key={pv.id}
                                        onClick={() => !isVariantOutOfStock && setSelectedVariant(pv.id)}
                                        disabled={isVariantOutOfStock || isOutOfStock}
                                        className={`relative py-3 px-3 rounded-lg font-medium text-sm transition-all duration-300 border-2 ${
                                            isSelected
                                                ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-300 shadow-lg scale-105'
                                                : isVariantOutOfStock
                                                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                                                : 'bg-white text-slate-700 border-slate-300 hover:border-blue-400 hover:shadow-md'
                                        }`}
                                    >
                                        <div className="flex flex-col items-center gap-1">
                                            <span>{formatVariantLabel(pv) || 'One Size'}</span>
                                            <span className="text-xs opacity-75">
                                                {isVariantOutOfStock ? 'Out' : isLowStock ? `${pv.availableUnits} left` : 'In stock'}
                                            </span>
                                        </div>
                                        {isLowStock && !isVariantOutOfStock && (
                                            <div className="absolute top-1 right-1 w-2 h-2 bg-amber-500 rounded-full animate-pulse"></div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        {selectedVariant && (
                            <div className="mt-3 flex items-center gap-2">
                                <div className="w-2.5 h-2.5 bg-emerald-600 rounded-full animate-pulse"></div>
                                <p className="text-xs text-emerald-700 font-medium">Variant selected</p>
                            </div>
                        )}
                    </div>
                )}

                <div className="flex items-end gap-5 mt-10">
                    {
                        cart[selectedVariant ? `${productId}-${selectedVariant}` : productId] && (
                            <div className="flex flex-col gap-3">
                                <p className="text-lg text-slate-800 font-semibold">Quantity</p>
                                <Counter productId={productId} selectedVariant={selectedVariant} />
                            </div>
                        )
                    }
                    <button 
                        onClick={() => !cart[selectedVariant ? `${productId}-${selectedVariant}` : productId] ? addToCartHandler() : router.push('/cart')} 
                        disabled={isOutOfStock && !cart[selectedVariant ? `${productId}-${selectedVariant}` : productId]}
                        className={`px-10 py-3 text-sm font-medium rounded-lg active:scale-95 btn-animate transition-all duration-300 shadow-md hover:shadow-lg ${
                            isOutOfStock && !cart[selectedVariant ? `${productId}-${selectedVariant}` : productId]
                                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                    >
                        {isOutOfStock && !cart[selectedVariant ? `${productId}-${selectedVariant}` : productId] ? 'Out of Stock' : !cart[selectedVariant ? `${productId}-${selectedVariant}` : productId] ? 'Add to Cart' : 'View Cart'}
                    </button>
                </div>
                <hr className="border-gray-300 my-5" />
                <div className="flex flex-col gap-4 text-slate-500">
                    <p className="flex gap-3 items-center"> <FontAwesomeIcon icon={faGlobe} className="text-base text-slate-400" /> Free shipping worldwide </p>
                    <p className="flex gap-3 items-center"> <FontAwesomeIcon icon={faCreditCard} className="text-base text-slate-400" /> 100% Secured Payment </p>
                    <p className="flex gap-3 items-center"> <FontAwesomeIcon icon={faTag} className="text-base text-slate-400" /> Trusted apparel brands </p>
                </div>

            </div>
        </div>
    )
}

export default ProductDetails