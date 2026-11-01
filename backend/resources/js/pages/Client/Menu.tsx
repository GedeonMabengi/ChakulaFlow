import { Head, Link } from '@inertiajs/react';
import Badge from '@/components/chakula/badge';
import Button from '@/components/chakula/button';

interface Dish {
    id: number;
    name: string;
    description: string;
    price: number;
    preparation_time: number;
    image_path: string | null;
    is_available: boolean;
}

interface Category {
    id: number;
    name: string;
    dishes: Dish[];
}

export default function Menu({ restaurant, table, categories }: { restaurant: any; table: any; categories: Category[] }) {
    return (
        <>
            <Head title={`${restaurant.name} — Menu`} />
            <div className="pb-24">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h1 className="font-black text-2xl tracking-tight">{restaurant.name}</h1>
                        <Badge variant="secondary">Table {table.number}</Badge>
                    </div>
                    <Link href={`/menu/${table.qr_code_token}/cart`} className="relative">
                        <Button variant="primary" size="sm">🛍️ Panier</Button>
                    </Link>
                </div>

                {/* Categories */}
                <div className="flex gap-2 overflow-x-auto pb-4 mb-6 scrollbar-hide">
                    {categories.map((cat) => (
                        <a key={cat.id} href={`#cat-${cat.id}`} className="flex-shrink-0 px-4 py-2 bg-white border-[3px] border-[#0B0C0F] rounded-full font-black text-sm shadow-[3px_3px_0_#0B0C0F] hover:bg-[#EFFF00] transition-colors">
                            {cat.name}
                        </a>
                    ))}
                </div>

                {/* Dishes */}
                <div className="space-y-8">
                    {categories.map((cat) => (
                        <div key={cat.id} id={`cat-${cat.id}`}>
                            <h2 className="font-black text-xl mb-4">{cat.name}</h2>
                            <div className="grid gap-4">
                                {cat.dishes.map((dish) => (
                                    <Link key={dish.id} href={`/menu/${table.qr_code_token}/dish/${dish.id}`} className="block">
                                        <div className="bg-white border-[3px] border-[#0B0C0F] rounded-2xl overflow-hidden shadow-[4px_4px_0_#0B0C0F] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0_#0B0C0F] transition-all">
                                            <div className="h-36 bg-gradient-to-br from-[#EFFF00] to-[#39FF14] border-b-[3px] border-[#0B0C0F] flex items-center justify-center text-4xl">
                                                🍽️
                                            </div>
                                            <div className="p-4">
                                                <div className="flex items-start justify-between gap-2">
                                                    <h3 className="font-black text-lg">{dish.name}</h3>
                                                    <span className="font-black text-[#FF006E] text-lg whitespace-nowrap">{dish.price.toLocaleString()} {restaurant.currency}</span>
                                                </div>
                                                <p className="text-sm font-semibold text-[#888] mt-1 line-clamp-2">{dish.description}</p>
                                                <div className="mt-3">
                                                    <Badge variant="primary">⏱ {dish.preparation_time} min</Badge>
                                                </div>
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
}
