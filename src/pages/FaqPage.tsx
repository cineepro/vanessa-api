// src/pages/FaqPage.tsx — Site officiel Vanessa : questions fréquentes
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { PageHeader, Section, Container, CtaBand } from '@/components/site/blocks';

const FAQ: { q: string; a: React.ReactNode }[] = [
    { q: 'Vanessa est-elle une vraie personne ?', a: 'Non, c’est une intelligence artificielle. Elle ne prétend jamais être une personne réelle et peut se tromper.' },
    { q: 'Où puis-je parler à Vanessa ?', a: <>Sur le site de l’application, depuis votre navigateur. Il n’existe pas, pour l’instant, d’application à installer depuis un magasin.</> },
    { q: 'Puis-je publier en anonyme ?', a: <>Oui. Votre nom n’est alors affiché à personne d’autre. La plateforme garde toutefois une trace technique de l’auteur, utilisée uniquement pour la modération en cas de signalement grave. Voir <Link className="font-semibold text-ochre underline" to="/confiance">Confiance et sécurité</Link>.</> },
    { q: 'Que retient Vanessa de moi ?', a: 'Certains éléments d’une conversation à l’autre, pour des échanges plus naturels. Vous pouvez consulter et effacer ce qu’elle a retenu depuis votre profil.' },
    { q: 'Pourquoi Vanessa me dit-elle qu’elle n’est plus disponible ?', a: 'Pour qu’elle reste disponible pour tout le monde, le nombre d’échanges par jour et par personne est limité. Elle vous le dit et vous donne rendez-vous le lendemain.' },
    { q: 'Comment signaler un contenu ?', a: 'Avec le bouton « Signaler » sur le contenu. L’équipe de modération l’examine et peut le masquer, le supprimer ou sanctionner son auteur.' },
    { q: 'Les informations de Ça Parle sont-elles vraies ?', a: 'Pas forcément. Une histoire passe de « rumeur » à « en vérification », puis « confirmée » ou « démentie ». Gardez votre esprit critique.' },
    { q: 'Comment obtenir une clé API ?', a: <>Créez un compte, ouvrez la <Link className="font-semibold text-ochre underline" to="/console">console</Link> et proposez un montant pour un volume de tokens. Après confirmation du paiement, votre clé est activée. Détails sur la page <Link className="font-semibold text-ochre underline" to="/tarifs">Tarifs</Link>.</> },
    { q: 'Quelles sont les limites de l’API ?', a: '20 requêtes par minute et par clé, 300 tokens par réponse par défaut (1024 au maximum), 2000 caractères pour le champ context.' },
    { q: 'Puis-je changer la personnalité de Vanessa via l’API ?', a: 'Non. Le champ context ajoute des informations ou un thème, mais ne peut jamais remplacer son ton ni ses garde-fous.' },
    { q: 'Je représente une association ou un média. Que puis-je faire ?', a: <>Un connecteur partenaire peut relier Vanessa à votre expertise, et un volume peut être offert. Voir la page <Link className="font-semibold text-ochre underline" to="/entreprises">Entreprises</Link>.</> },
];

export default function FaqPage() {
    return (
        <>
            <PageHeader eyebrow="FAQ" title="Questions fréquentes" intro="Vous ne trouvez pas votre réponse ? Écrivez-nous." />
            <Section>
                <Container className="!px-0 max-w-3xl">
                    <div className="space-y-3">
                        {FAQ.map((item) => (
                            <details key={item.q} className="group rounded-2xl border border-gray-200 bg-white p-5">
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
                                    {item.q}
                                    <ChevronDown className="h-5 w-5 shrink-0 text-ochre transition-transform group-open:rotate-180" aria-hidden="true" />
                                </summary>
                                <div className="mt-3 text-base leading-relaxed text-gray-700">{item.a}</div>
                            </details>
                        ))}
                    </div>
                </Container>
            </Section>
            <CtaBand title="Une autre question ?" primary={{ label: 'Nous contacter', to: '/contact' }} />
        </>
    );
}
