import { Head } from '@inertiajs/react';
import Button from '@/components/chakula/button';
import Card from '@/components/chakula/card';

export default function Welcome() {
    return (
        <>
            <Head title="Chakula Flow — Commande digitale pour restaurants" />
            <div className="min-h-screen bg-[#FAFAFA] text-[#0B0C0F]">
                {/* Marquee */}
                <div className="bg-[#FF006E] border-y-[3px] border-[#0B0C0F] py-3 overflow-hidden whitespace-nowrap">
                    <div className="inline-block animate-[marquee_20s_linear_infinite] font-black text-sm uppercase tracking-wider">
                        🍔 Commande sans serveur &nbsp; • &nbsp; 🔔 Notification temps réel &nbsp; • &nbsp; 📱 QR Code par table &nbsp; • &nbsp; 💳 Paiement mobile &nbsp; • &nbsp; 🧾 Facture digitale &nbsp; • &nbsp;
                        🍔 Commande sans serveur &nbsp; • &nbsp; 🔔 Notification temps réel &nbsp; • &nbsp; 📱 QR Code par table &nbsp; • &nbsp; 💳 Paiement mobile &nbsp; • &nbsp; 🧾 Facture digitale &nbsp; • &nbsp;
                    </div>
                </div>

                {/* Header */}
                <header className="sticky top-0 z-50 bg-[#FAFAFA]/90 border-b-[3px] border-[#0B0C0F] backdrop-blur-md">
                    <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                        <img src="/chakula-logo-horizontal.svg" alt="Chakula Flow" className="h-10" />
                        <nav className="hidden md:flex gap-8 font-bold text-sm">
                            <a href="#features" className="hover:translate-y-[-2px] transition-transform">Fonctionnalités</a>
                            <a href="#pricing" className="hover:translate-y-[-2px] transition-transform">Tarifs</a>
                        </nav>
                        <Button variant="dark" size="sm" href="/admin">Espace restaurateur</Button>
                    </div>
                </header>

                {/* Hero */}
                <section className="py-20 px-6">
                    <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-12 items-center">
                        <div>
                            <div className="inline-flex items-center gap-2 bg-[#39FF14] border-[3px] border-[#0B0C0F] px-4 py-2 rounded-full font-black text-xs mb-6 shadow-[3px_3px_0_#0B0C0F]">
                                ⚡ Version 1.0 disponible
                            </div>
                            <h1 className="text-5xl md:text-6xl font-black leading-[1.05] tracking-tight mb-6">
                                Scan. Commande.<br />
                                Mange. <span className="text-[#FF006E]">Cashless.</span>
                            </h1>
                            <p className="text-lg font-medium mb-8 max-w-md">
                                Fini les menus en papier et l'attente du serveur. Chaque table devient une borne de commande intelligente.
                            </p>
                            <div className="flex flex-wrap gap-4">
                                <Button variant="primary" href="/demo">Voir la démo →</Button>
                                <Button variant="accent" href="#pricing">Tarifs & Offres</Button>
                            </div>
                        </div>
                        <div className="flex justify-center">
                            <div className="w-[280px] h-[560px] bg-[#0B0C0F] rounded-[40px] p-3 border-[6px] border-[#0B0C0F] shadow-[20px_30px_0_rgba(0,0,0,0.2)]">
                                <div className="w-full h-full bg-gradient-to-b from-white to-[#f5f5f5] rounded-[32px] p-5 flex flex-col gap-3 overflow-hidden">
                                    <div className="w-20 h-6 bg-[#0B0C0F] rounded-b-2xl mx-auto -mt-5" />
                                    <div className="bg-[#EFFF00] border-[2px] border-[#0B0C0F] rounded-2xl p-4 shadow-[4px_4px_0_#0B0C0F]">
                                        <h4 className="font-black text-sm">🍗 Poulet Braisé</h4>
                                        <p className="text-xs font-bold">15 000 CDF • 20 min</p>
                                    </div>
                                    <div className="bg-[#FF006E] text-white border-[2px] border-[#0B0C0F] rounded-2xl p-4 shadow-[4px_4px_0_#0B0C0F]">
                                        <h4 className="font-black text-sm">🔔 Commande #12 prête !</h4>
                                        <p className="text-xs font-bold">Table 4 — Récupérer au comptoir</p>
                                    </div>
                                    <div className="bg-[#39FF14] border-[2px] border-[#0B0C0F] rounded-2xl p-4 shadow-[4px_4px_0_#0B0C0F]">
                                        <h4 className="font-black text-sm">💳 Paiement confirmé</h4>
                                        <p className="text-xs font-bold">MPesa • 45 000 CDF</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Steps */}
                <section id="features" className="py-20 px-6 border-t-[3px] border-[#0B0C0F]">
                    <div className="max-w-6xl mx-auto">
                        <div className="text-center mb-14">
                            <h2 className="text-4xl font-black tracking-tight mb-4">Comment ça marche ?</h2>
                            <p className="text-lg font-medium text-[#888]">Trois étapes. Zéro friction.</p>
                        </div>
                        <div className="grid md:grid-cols-3 gap-6">
                            <Card className="bg-[#EFFF00]">
                                <div className="w-12 h-12 bg-[#0B0C0F] text-[#FAFAFA] rounded-full flex items-center justify-center font-black text-xl mb-4 shadow-[3px_3px_0_rgba(0,0,0,0.2)]">1</div>
                                <h3 className="font-black text-xl mb-2">Scannez le QR</h3>
                                <p className="text-sm font-bold">Le client scanne le QR sur sa table. Le menu s'ouvre instantanément. Pas d'app.</p>
                            </Card>
                            <Card className="bg-[#39FF14]">
                                <div className="w-12 h-12 bg-[#0B0C0F] text-[#FAFAFA] rounded-full flex items-center justify-center font-black text-xl mb-4 shadow-[3px_3px_0_rgba(0,0,0,0.2)]">2</div>
                                <h3 className="font-black text-xl mb-2">Commande en direct</h3>
                                <p className="text-sm font-bold">Choix des plats, temps d'attente en temps réel, envoi direct en cuisine.</p>
                            </Card>
                            <Card className="bg-[#FF006E] text-white">
                                <div className="w-12 h-12 bg-[#0B0C0F] text-[#FAFAFA] rounded-full flex items-center justify-center font-black text-xl mb-4 shadow-[3px_3px_0_rgba(0,0,0,0.2)]">3</div>
                                <h3 className="font-black text-xl mb-2">Notification & Paiement</h3>
                                <p className="text-sm font-bold opacity-90">Le client est notifié quand c'est prêt. Paiement mobile. Facture SMS.</p>
                            </Card>
                        </div>
                    </div>
                </section>

                {/* Features */}
                <section className="py-20 px-6 bg-[#0B0C0F] text-[#FAFAFA] border-y-[3px] border-[#0B0C0F]">
                    <div className="max-w-6xl mx-auto">
                        <div className="text-center mb-14">
                            <h2 className="text-4xl font-black tracking-tight mb-4 text-[#EFFF00]">Tout ce qu'il faut.</h2>
                            <p className="text-lg font-medium text-[#888]">Conçu pour les restaurants africains.</p>
                        </div>
                        <div className="grid md:grid-cols-2 gap-6">
                            {[
                                { icon: '📱', title: 'Menu Digital QR', desc: 'Un QR par table. Menu temps réel. Plus de prix obsolètes.' },
                                { icon: '⏱️', title: 'Temps de préparation', desc: 'Le cuisinier règle le temps. Le client sait quand manger.' },
                                { icon: '🔔', title: 'Notifications temps réel', desc: 'Push ou SMS. Le client sait quand se lever.' },
                                { icon: '🧾', title: 'Facture digitale auto', desc: 'PDF avec TVA. Export comptable. Zéro calculatrice.' },
                                { icon: '🎁', title: 'Bonus & Fidélité', desc: '5ème plat gratuit, happy hour, points par téléphone.' },
                                { icon: '🏍️', title: 'Livraison & À emporter', desc: 'Même outil, deux usages. Un seul backend.' },
                            ].map((f) => (
                                <div key={f.title} className="bg-[#181A20] border-[3px] border-[#2A2D36] rounded-3xl p-8 hover:border-[#EFFF00] hover:translate-y-[-4px] transition-all">
                                    <div className="w-14 h-14 bg-[#EFFF00] border-[3px] border-[#0B0C0F] rounded-2xl flex items-center justify-center text-2xl mb-5 shadow-[4px_4px_0_#0B0C0F]">{f.icon}</div>
                                    <h3 className="font-black text-lg text-[#EFFF00] mb-2">{f.title}</h3>
                                    <p className="text-sm font-medium text-[#A0A3AD]">{f.desc}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Pricing */}
                <section id="pricing" className="py-20 px-6 bg-white">
                    <div className="max-w-4xl mx-auto">
                        <div className="text-center mb-14">
                            <h2 className="text-4xl font-black tracking-tight mb-4">Deux façons de l'adopter.</h2>
                            <p className="text-lg font-medium text-[#888]">Chaque restaurant n'a pas les mêmes besoins.</p>
                        </div>
                        <div className="grid md:grid-cols-2 gap-7">
                            <Card className="bg-[#EFFF00] relative overflow-hidden">
                                <div className="absolute top-5 right-[-40px] bg-[#0B0C0F] text-[#FAFAFA] text-xs font-black py-1 px-10 rotate-45">Populaire</div>
                                <h3 className="font-black text-2xl mb-2">Licence Unique</h3>
                                <div className="text-5xl font-black tracking-tight mb-6">1 200 $</div>
                                <ul className="space-y-3 mb-8 text-sm font-bold">
                                    {['Installation sur votre serveur', 'Code source complet', '1 an de mises à jour', 'Support WhatsApp 30 jours', 'Zéro abonnement'].map((i) => (
                                        <li key={i} className="flex items-center gap-2 border-b-[2px] border-dashed border-black/10 pb-2">✅ {i}</li>
                                    ))}
                                </ul>
                                <Button variant="dark" className="w-full">Demander un devis</Button>
                            </Card>
                            <Card className="bg-[#00F0FF] relative overflow-hidden">
                                <div className="absolute top-5 right-[-40px] bg-[#0B0C0F] text-[#FAFAFA] text-xs font-black py-1 px-10 rotate-45">SaaS</div>
                                <h3 className="font-black text-2xl mb-2">Abonnement Cloud</h3>
                                <div className="text-5xl font-black tracking-tight mb-6">89 $/mo</div>
                                <ul className="space-y-3 mb-8 text-sm font-bold">
                                    {['Hébergement inclus', 'Mises à jour auto', 'Support prioritaire', 'Multi-caisses', 'Backup quotidien'].map((i) => (
                                        <li key={i} className="flex items-center gap-2 border-b-[2px] border-dashed border-black/10 pb-2">✅ {i}</li>
                                    ))}
                                </ul>
                                <Button variant="dark" className="w-full">Commencer gratuitement</Button>
                            </Card>
                        </div>
                    </div>
                </section>

                {/* CTA */}
                <section className="py-24 px-6 bg-[#EFFF00] border-y-[3px] border-[#0B0C0F] text-center relative overflow-hidden">
                    <div className="absolute inset-0 opacity-[0.04] bg-[repeating-linear-gradient(45deg,transparent,transparent_20px,#000_20px,#000_40px)]" />
                    <div className="relative z-10 max-w-2xl mx-auto">
                        <h2 className="text-4xl md:text-5xl font-black tracking-tight mb-5">Prêt à numériser votre restaurant ?</h2>
                        <p className="text-lg font-bold mb-8">Réservez une démo de 15 minutes. On installe un QR en direct.</p>
                        <div className="flex flex-wrap gap-4 justify-center">
                            <Button variant="dark" size="lg">📅 Réserver ma démo</Button>
                            <Button variant="accent" size="lg">📱 Voir sur mobile</Button>
                        </div>
                    </div>
                </section>

                {/* Footer */}
                <footer className="bg-[#0B0C0F] text-[#FAFAFA] py-16 px-6">
                    <div className="max-w-6xl mx-auto grid md:grid-cols-4 gap-10 mb-10">
                        <div>
                            <img src="/chakula-logo-horizontal.svg" alt="Chakula Flow" className="h-10 mb-4" style={{ filter: 'brightness(0) invert(1)' }} />
                            <p className="text-sm font-medium text-[#888]">Commande digitale pour restaurants africains. Conçu à Kinshasa.</p>
                        </div>
                        <div>
                            <h4 className="text-xs font-black uppercase tracking-wider text-[#39FF14] mb-4">Produit</h4>
                            <ul className="space-y-2 text-sm font-bold text-[#888]">
                                <li><a href="#" className="hover:text-[#EFFF00]">Fonctionnalités</a></li>
                                <li><a href="#" className="hover:text-[#EFFF00]">Tarifs</a></li>
                                <li><a href="#" className="hover:text-[#EFFF00]">API</a></li>
                            </ul>
                        </div>
                        <div>
                            <h4 className="text-xs font-black uppercase tracking-wider text-[#39FF14] mb-4">Ressources</h4>
                            <ul className="space-y-2 text-sm font-bold text-[#888]">
                                <li><a href="#" className="hover:text-[#EFFF00]">Documentation</a></li>
                                <li><a href="#" className="hover:text-[#EFFF00]">Guide</a></li>
                                <li><a href="#" className="hover:text-[#EFFF00]">FAQ</a></li>
                            </ul>
                        </div>
                        <div>
                            <h4 className="text-xs font-black uppercase tracking-wider text-[#39FF14] mb-4">Contact</h4>
                            <ul className="space-y-2 text-sm font-bold text-[#888]">
                                <li><a href="#" className="hover:text-[#EFFF00]">WhatsApp</a></li>
                                <li><a href="#" className="hover:text-[#EFFF00]">Email</a></li>
                            </ul>
                        </div>
                    </div>
                    <div className="border-t border-[#222] pt-6 text-center text-xs font-bold text-[#555]">
                        © 2026 Chakula Flow — GMK_dev. Tous droits réservés.
                    </div>
                </footer>
            </div>
            <style>{`
                @keyframes marquee {
                    0% { transform: translateX(0); }
                    100% { transform: translateX(-50%); }
                }
            `}</style>
        </>
    );
}
