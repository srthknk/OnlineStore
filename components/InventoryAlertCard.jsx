'use client'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faExclamationCircle, faTrendingDown, faBox } from '@fortawesome/free-solid-svg-icons'
import { formatVariantLabel } from "@/lib/apparel"

export default function InventoryAlertCard({ product }) {
    const variants = product.productVariants || []
    const outOfStock = variants.every((variant) => variant.availableUnits === 0)
    const lowStockVariants = variants.filter((variant) => variant.availableUnits > 0 && variant.availableUnits <= 2)
    const lowStock = !outOfStock && (product.totalUnits <= 10 || lowStockVariants.length > 0)

    if (!outOfStock && !lowStock) {
        return null
    }

    return (
        <div className={`p-3 rounded-lg border-2 mb-3 ${
            outOfStock ? 'bg-red-50 border-red-300' : 'bg-yellow-50 border-yellow-300'
        }`}>
            <div className="flex items-start gap-3">
                {outOfStock ? (
                    <FontAwesomeIcon icon={faExclamationCircle} className="text-red-600 flex-shrink-0 mt-1 text-lg" />
                ) : (
                    <FontAwesomeIcon icon={faTrendingDown} className="text-yellow-600 flex-shrink-0 mt-1 text-lg" />
                )}
                <div className="flex-1 text-sm">
                    <p className={`font-semibold ${outOfStock ? 'text-red-700' : 'text-yellow-700'}`}>
                        {outOfStock ? '🚨 Out of Stock' : '⚠️ Low Stock Alert'}
                    </p>
                    <div className={`text-xs mt-1 ${outOfStock ? 'text-red-600' : 'text-yellow-600'}`}>
                        {outOfStock ? <p>All size and color options are out of stock</p> : lowStockVariants.map((variant) => (
                            <p key={variant.id}>{formatVariantLabel(variant) || 'One Size'}: {variant.availableUnits} left</p>
                        ))}
                        {lowStock && lowStockVariants.length === 0 && <p>Only {product.totalUnits} units remain</p>}
                    </div>
                </div>
            </div>
        </div>
    )
}
