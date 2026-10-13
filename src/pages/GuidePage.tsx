// src/pages/GuidePage.tsx — Site officiel Vanessa : guide d'utilisation de l'application
import { PageHeader, Section, Container, CtaBand } from '@/components/site/blocks';
import { APP_OPEN_URL } from '@/config/site';

interface Item { title: string; text: string }
const GROUPS: { id: string; heading: string; items: Item[] }[] = [
    {
        id: 'ca-parle', heading: 'Ça Parle : les histoires',
        items: [
            { title: 'Publier', text: 'Chaque publication est une « histoire » avec un type (Ragot, Révélation, Témoignage, Rumeur) et un statut qui évolue : rumeur, en vérification, confirmée ou démentie. L’auteur peut ajouter des mises à jour au fil du temps.' },
            { title: 'L’anonymat', text: 'Vous pouvez publier une histoire ou un commentaire en anonyme : votre nom n’est affiché à personne d’autre. La plateforme garde une trace technique de l’auteur pour la modération en cas de signalement grave.' },
            { title: 'Réagir', text: 'Posez une réaction rapide, ou votez si vous y croyez (Vrai, Possible, Faux). Une seule réaction active à la fois par histoire.' },
            { title: 'Prédictions', text: 'L’auteur peut lancer une prédiction (« Que va-t-il se passer ensuite ? »). Chacun vote une fois. Quand l’auteur la résout, votre fiabilité et votre réputation évoluent.' },
            { title: 'Réputation et badges', text: 'Publier, commenter et bien prédire fait monter votre niveau, votre score de réputation et votre indice de fiabilité, visibles sur votre profil. Des badges se débloquent automatiquement.' },
            { title: 'Fiches références', text: 'Chaque histoire peut être rattachée à des fiches (personnes, événements, sujets) qui regroupent toutes les histoires qui les concernent : la mémoire collective de la plateforme.' },
            { title: 'Signaler un contenu', text: 'Si un contenu vous semble problématique, utilisez « Signaler ». L’équipe de modération l’examine et peut le masquer, le supprimer ou sanctionner son auteur.' },
            { title: 'Messagerie', text: 'Démarrez une conversation privée avec l’auteur d’une histoire (si elle n’est pas anonyme), ou recherchez une personne depuis l’onglet Messages.' },
        ],
    },
    {
        id: 'vanessa', heading: 'Vanessa',
        items: [
            { title: 'Discuter', text: 'Discutez avec elle en texte ou en vocal, envoyez-lui une photo : elle réagit avec humour tout en restant sérieuse sur les sujets sensibles.' },
            { title: 'Sa mémoire', text: 'Elle retient certains éléments d’une conversation à l’autre. Consultez et effacez ce qu’elle a retenu depuis votre profil.' },
            { title: 'Les connecteurs', text: 'Une conversation peut être liée à un partenaire (association, média). Une pastille apparaît en haut du chat ; Vanessa garde son ton mais reste factuelle sur le sujet.' },
            { title: 'Limite quotidienne', text: 'Il y a une limite raisonnable d’échanges par jour et par personne. Si vous l’atteignez, elle vous le dit et vous donne rendez-vous le lendemain.' },
        ],
    },
    {
        id: 'ca-sert', heading: 'Ça sert : les bons plans',
        items: [
            { title: 'La carte', text: 'Ça sert regroupe les bons plans locaux (lieux, services) et les prix du moment, partagés par la communauté. Elle s’affiche par défaut sous forme de carte.' },
            { title: 'Ajouter un bon plan', text: 'Depuis « Balance ton bon plan », choisissez un lieu ou service, ou un prix. Pour un lieu, indiquez sa position sur la petite carte, ou utilisez « Me localiser ici ».' },
            { title: 'Validation', text: 'Chaque nouveau bon plan est vérifié avant d’apparaître publiquement, pour éviter doublons et informations fausses. Suivez l’avancement dans vos contributions.' },
            { title: 'Confirmer', text: 'Sur chaque fiche, « Confirmé » permet à la communauté de valider qu’un bon plan est toujours d’actualité.' },
            { title: 'Itinéraire', text: 'Cliquez un lieu sur la carte pour demander un itinéraire routier depuis votre position, avec distance et durée (localisation à autoriser).' },
        ],
    },
    {
        id: 'autres', heading: 'Autres fonctionnalités',
        items: [
            { title: 'Notifications', text: 'Vous êtes notifié en temps réel des réactions, commentaires, messages et relances de Vanessa, configurable dans les paramètres de votre appareil.' },
            { title: 'Newsletter', text: 'Un résumé occasionnel de l’actualité de la plateforme par email. Vous pouvez vous désinscrire à tout moment via le lien présent dans chaque envoi.' },
        ],
    },
];

export default function GuidePage() {
    return (
        <>
            <PageHeader eyebrow="Guide d’utilisation" title="Comment fonctionne Vanessa" intro="Le mode d’emploi de l’application, section par section." />
            <Section>
                <Container className="!px-0">
                    <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
                        <nav aria-label="Sur cette page" className="lg:sticky lg:top-24 lg:self-start">
                            <p className="mb-2 font-display font-semibold text-ink">Sur cette page</p>
                            <ul className="flex flex-wrap gap-2 lg:block lg:space-y-1">
                                {GROUPS.map((g) => (
                                    <li key={g.id}><a href={`#${g.id}`} className="inline-block rounded-full px-3 py-1 text-base text-gray-700 hover:bg-brand-tint lg:block lg:rounded-lg lg:px-2">{g.heading}</a></li>
                                ))}
                            </ul>
                        </nav>
                        <div className="max-w-3xl space-y-12">
                            {GROUPS.map((g) => (
                                <section key={g.id} id={g.id} className="scroll-mt-24">
                                    <h2 className="font-display text-2xl font-bold text-ink">{g.heading}</h2>
                                    <dl className="mt-5 space-y-5">
                                        {g.items.map((it) => (
                                            <div key={it.title} className="rounded-2xl border border-gray-200 bg-white p-5">
                                                <dt className="font-display text-lg font-semibold text-ink">{it.title}</dt>
                                                <dd className="mt-1 text-base leading-relaxed text-gray-700">{it.text}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                </section>
                            ))}
                        </div>
                    </div>
                </Container>
            </Section>
            <CtaBand title="Prêt à essayer ?" primary={{ label: 'Ouvrir l’application', href: APP_OPEN_URL }} />
        </>
    );
}
