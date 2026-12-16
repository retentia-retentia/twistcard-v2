// Données de démonstration. Dans la version branchée, tout ceci viendra de l'API TWIST.
export const user = {
  firstName: 'Alex',
  lastName: 'Tremblay',
  email: 'alex.tremblay@exemple.ca',
  phoneMasked: '(•••) •••-4321',
  phoneLast4: '4321',
  timezone: 'America/Toronto',
}

export const card = {
  product: 'Twist Zenith',
  numberMasked: '714 •••• ••• 2048',
  numberFull: '714 6156 712 2048',
  expiry: '12/28',
  holder: 'Alex Tremblay',
  purchaseRate: 19.95,
  purchasePromo: 0,
  advanceRate: 21.95,
  advancePromo: 14.95,
  limit: 1250,
  available: 860.4,
  reserved: 0,
  availableAfterReserve: 860.4,
  balance: 389.6,
  processing: 0,
  demoTwistCode: '482 917',
}

/** Mode réel : vrai quand l'aperçu est branché sur l'API (BD + status server). */
export type Impersonation = { admin: string; until: string; clientId: string }
export const session: { live: boolean; real: boolean; twistCode: string; impersonation: Impersonation | null } = { live: false, real: false, twistCode: '', impersonation: null }

type Me = { user: Partial<typeof user>; card: Partial<typeof card> | null; impersonation?: Impersonation }
/** Remplace les données de démo par celles du client connecté. */
/** Code affiché sur la carte et dans le parcours TWIST CODE. */
export const currentTwistCode = () => (session.real ? session.twistCode : card.demoTwistCode.replace(' ', ''))

export function hydrate(me: Me) {
  Object.assign(user, me.user)
  if (me.card) Object.assign(card, me.card)
  session.real = true
  session.impersonation = me.impersonation ?? null
  card.demoTwistCode = ''
}

export async function api<T = any>(path: string, body?: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const r = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
  }).catch(() => null)
  if (!r) return { ok: false, status: 0, data: {} as T }
  const data = await r.json().catch(() => ({}))
  return { ok: r.ok, status: r.status, data }
}

export const contact = {
  phone: '1 (647) 689-8862',
  phoneHref: 'tel:16476898862',
  email: 'info@twistcard.ca',
  faq: 'https://twistcard.ca/faq',
  terms: 'https://twistcard.ca',
  statements: 'https://clients.neocapital.ca/accounts/signin/?next=/dashboard/',
}


export type Category = 'mode' | 'sante' | 'sport' | 'loisirs' | 'animaux' | 'auto' | 'maison' | 'enfants'
export const categories: { id: Category; fr: string; en: string }[] = [
  { id: 'mode', fr: 'Mode et bijoux', en: 'Fashion & jewelry' },
  { id: 'sante', fr: 'Santé et beauté', en: 'Health & beauty' },
  { id: 'sport', fr: 'Sport', en: 'Fitness' },
  { id: 'loisirs', fr: 'Loisirs', en: 'Leisure' },
  { id: 'animaux', fr: 'Animaux', en: 'Pets' },
  { id: 'auto', fr: 'Auto et assurance', en: 'Auto & insurance' },
  { id: 'maison', fr: 'Maison et jardin', en: 'Home & garden' },
  { id: 'enfants', fr: 'Enfants', en: 'Kids' },
]

export type Merchant = {
  id: string; name: string; domain: string; url: string; category: Category
  payment: boolean; perks: boolean; color: string; ink: string; short: { fr: string; en: string }; description: string
  /** Logo SVG de la boutique (texte SVG) */
  logo?: string
  /** Logo en image (https), géré dans l'admin */
  logoUrl?: string
  /** Nombre de produits au catalogue */
  products?: number
  /** Offres du marchand, gérées dans l'admin */
  offers?: Offer[]
}

export type Offer = {
  id: string; title: { fr: string; en: string }; text?: { fr: string; en: string }
  code?: string; url?: string; /** AAAA-MM-JJ, dernier jour inclus */ ends?: string; active?: boolean
}

/** Offres actives et non expirées (la date de fin est incluse). */
export function activeOffers(m: Merchant): Offer[] {
  const today = new Date().toLocaleDateString('en-CA')
  return (m.offers ?? []).filter(o => o.active !== false && (o.title?.fr || o.title?.en) && (!o.ends || o.ends >= today))
}

/** Les 8 boutiques en ligne (projet Vercel shophubgroup). Adresses à garder identiques à SHOP_HOSTS dans pay.mjs. */

export const twistShops: Merchant[] = [
  { id: 'taigagym', name: 'Taiga Gym', domain: 'taigagym.vercel.app', url: 'https://taigagym.vercel.app', category: 'sport', payment: true, perks: false, products: 77, color: '#17191C', ink: '#FF5A1F',
    short: { fr: 'Plus fort que l’hiver. Équipement de gym pour la maison.', en: 'Stronger than winter. Home gym equipment.' },
    description: "Racks, bancs, poids et cardio pour ton garage ou ton sous-sol. Guide d'équipement (espace + objectif + budget) qui compose un ensemble prêt à ajouter au panier,. Livraison 15 $, gratuite dès 150 $." },
  { id: 'minoumaison', name: 'Moustache', domain: 'minoumaison.vercel.app', url: 'https://minoumaison.vercel.app', category: 'animaux', payment: true, perks: false, products: 86, color: '#C8643B', ink: '#FBF4EA',
    short: { fr: 'Ici, le chat est chez lui. Meubles pour chats.', en: 'Where the cat is home. Cat furniture.' },
    description: 'Des meubles pour chats aussi beaux que votre salon : arbres à chat, catios, meubles à litière. Livraison 15 $, gratuite dès 150 $.' },
  { id: 'bureaubrio', name: 'Studio Brio', domain: 'bureaubrio.vercel.app', url: 'https://bureaubrio.vercel.app', category: 'maison', payment: true, perks: false, products: 68, color: '#2F5D8C', ink: '#E8DCCB',
    short: { fr: 'Travailler avec brio. Bureaux et chaises ergonomiques.', en: 'Work with brio. Desks and ergonomic chairs.' },
    description: "Bureaux assis-debout, chaises ergonomiques et rangements pensés pour les petits espaces. « Composer mon poste » : bureau, chaise et rangement en un clic. Livraison 15 $, gratuite dès 150 $." },
  { id: 'gramme', name: 'Gramme', domain: 'gramme-boutique.vercel.app', url: 'https://gramme-boutique.vercel.app', category: 'sante', payment: true, perks: false, color: '#C6F135', ink: '#111111',
    short: { fr: 'La nutrition sportive, au gramme près.', en: 'Sports nutrition, down to the gram.' },
    description: 'Protéines, créatine, hydratation et vitamines, avec l’étiquette complète sur chaque fiche et un quiz « Trouve ton supplément ». Livraison 15 $, gratuite dès 150 $. Catalogue de démonstration en attendant les produits des marques.' },
  { id: 'cabriole', name: 'Cabriole', domain: 'cabriole-boutique.vercel.app', url: 'https://cabriole-boutique.vercel.app', category: 'enfants', payment: true, perks: false, products: 98, color: '#FFD23F', ink: '#24263A',
    short: { fr: 'Ça roule, ça grimpe, ça grandit. Jeux et chambre d’enfant.', en: 'Ride it, climb it, grow with it. Kids’ play and bedroom.' },
    description: "Véhicules électriques, porteurs, balançoires et mobilier d'enfant, à magasiner par âge, avec un guide cadeaux. Livraison 15 $, gratuite dès 150 $." },
  { id: 'galerieetjardin', name: 'Verano', domain: 'galerieetjardin.vercel.app', url: 'https://galerieetjardin.vercel.app', category: 'maison', payment: true, perks: false, products: 92, color: '#2C4535', ink: '#E8DCCB',
    short: { fr: 'Vivre dehors, quatre saisons. Galerie, parasols, serres.', en: 'Outdoor living, four seasons. Porch, umbrellas, greenhouses.' },
    description: 'Salons de galerie, parasols, serres et accessoires de jardin pour vivre dehors au Québec, quatre saisons, avec des calculateurs de taille de parasol et de serre. Livraison 15 $, gratuite dès 150 $.' },
  { id: 'bivouac', name: 'Bivouac', domain: 'bivouac-boutique.vercel.app', url: 'https://bivouac-boutique.vercel.app', category: 'loisirs', payment: true, perks: false, products: 48, color: '#1F3B2D', ink: '#FFFFFF',
    short: { fr: 'Votre camp de base. Camping et plein air.', en: 'Your base camp. Camping and outdoors.' },
    description: 'Tentes, réchauds, glacières et équipement de camping pour partir en forêt ou en camping sauvage, partout au Québec et au Canada. Livraison 15 $, gratuite dès 150 $.' },
  { id: 'souschef', name: 'Sous-Chef', domain: 'souschef-boutique.vercel.app', url: 'https://souschef-boutique.vercel.app', category: 'maison', payment: true, perks: false, products: 39, color: '#2F3B34', ink: '#FBF8F3',
    short: { fr: 'Votre aide en cuisine. Équipement de cuisine maison.', en: 'Your kitchen helper. Home kitchen equipment.' },
    description: 'Petits électros, rangement et ustensiles pour la cuisine de la maison, avec les mesures sur chaque fiche. Livraison 15 $, gratuite dès 150 $.' },
]

const partnerMerchants: Merchant[] = [
  { id: 'milania', name: 'Milania & Co', domain: 'milaniaandco.ca', url: 'https://milaniaandco.ca/', category: 'mode', payment: true, perks: true, color: '#f3e6dc', ink: '#1c1c1c',
    short: { fr: 'Bijoux et accessoires de mode, livrés partout au Canada.', en: 'Jewelry and fashion accessories, shipped across Canada.' },
    description: "Milania & Co est une boutique canadienne en ligne spécialisée en bijoux et accessoires de mode. Sélectionnées auprès de fournisseurs de confiance, leurs collections allient élégance, qualité et confort pour sublimer le style du quotidien, du bureau à la soirée. L'équipe mise sur une expérience d'achat simple, un service attentionné, une livraison rapide d'un océan à l'autre et des options de paiement flexibles." },
  { id: 'ews', name: 'EWS Supplements', domain: 'ews-world.com', url: 'https://ews-world.com/', category: 'sante', payment: true, perks: true, color: '#111111', ink: '#d4a64a',
    short: { fr: 'Suppléments de performance fabriqués au Canada.', en: 'Performance supplements made in Canada.' },
    description: "EWS Supplements est une marque spécialisée dans les suppléments de performance conçus pour soutenir les athlètes, les passionnés de fitness et toute personne qui veut atteindre ses objectifs de santé. Fabriqués au Canada à partir d'ingrédients de qualité supérieure, sans compromis sur l'efficacité ni la sécurité, avec une approche scientifique et un engagement total envers la transparence." },
  { id: 'mindopus', name: 'Mindopus Games', domain: 'mindopus-games.com', url: 'https://mindopus-games.com/', category: 'loisirs', payment: true, perks: true, color: '#ffffff', ink: '#111111',
    short: { fr: "Jeux d'énigmes immersifs à vivre sur votre téléphone.", en: 'Immersive puzzle games played on your phone.' },
    description: "Mindopus Games crée des jeux d'énigmes immersifs qui transforment chaque lieu en terrain de jeu. Conçus pour stimuler la logique, la créativité et l'esprit d'équipe, ils allient exploration réelle et défis intellectuels, en famille, entre amis ou entre collègues, directement sur votre téléphone." },
  { id: 'petsluv', name: 'Pets LUV', domain: 'petsluv.ca', url: 'https://petsluv.ca/', category: 'animaux', payment: true, perks: true, color: '#ffe9ef', ink: '#d6336c',
    short: { fr: 'Accessoires et essentiels pour vos compagnons.', en: 'Accessories and essentials for your pets.' },
    description: "Pets LUV est une entreprise canadienne qui offre aux animaux et à leurs humains des produits de qualité, pratiques et adorables. Des accessoires au design unique jusqu'aux essentiels du quotidien, chaque produit allie style, confort et fonctionnalité avec un excellent rapport qualité-prix." },
  { id: 'activefitness', name: 'Active Fitness Canada', domain: 'activefitnesscanada.com', url: 'https://activefitnesscanada.com/', category: 'sport', payment: true, perks: true, color: '#e8f1ff', ink: '#0b4fb3',
    short: { fr: 'Équipement de mise en forme, financement offert.', en: 'Fitness equipment, financing available.' },
    description: "Active Fitness Canada est une boutique canadienne spécialisée en équipement et accessoires de mise en forme. Des produits de fournisseurs certifiés qui allient qualité, performance et durabilité, pour débutants comme athlètes confirmés, avec des options de paiement flexibles, dont le financement, et une livraison rapide partout au pays." },
  { id: 'drae', name: 'DRAE Collection', domain: 'draecollection.com', url: 'https://draecollection.com/', category: 'mode', payment: true, perks: true, color: '#f5f0ea', ink: '#2b2b2b',
    short: { fr: 'Bijoux canadiens résistants au ternissement, garantis 1 an.', en: 'Canadian tarnish-resistant jewelry, 1-year warranty.' },
    description: "DRAE Collection est une marque canadienne de bijoux modernes, élégants et durables. Conçus au Canada avec des matériaux de qualité résistants au ternissement et offerts avec une garantie d'un an, ses modèles allient style intemporel et accessibilité. Livraison dans le monde entier." },
  { id: 'blossom', name: 'Blossom Balanced Lifestyle', domain: 'blossomblifestyle.com', url: 'https://blossomblifestyle.com/', category: 'sante', payment: true, perks: true, color: '#fdeef3', ink: '#b03a6b',
    short: { fr: 'Bien-être et suppléments pensés pour les femmes.', en: 'Wellness and supplements designed for women.' },
    description: "Blossom Balanced Lifestyle est une marque bien-être dédiée aux femmes qui souhaitent cultiver l'équilibre, la vitalité et la confiance en soi. Suppléments de haute qualité et outils d'accompagnement holistiques, du cycle menstruel à la ménopause, à partir d'ingrédients naturels et efficaces." },
  { id: 'h24', name: 'Service H24', domain: 'serviceh24.ca', url: 'https://serviceh24.ca/', category: 'auto', payment: true, perks: true, color: '#fff3e0', ink: '#e65100',
    short: { fr: 'Assistance routière 24 h sur 24 au Québec.', en: '24/7 roadside assistance in Québec.' },
    description: "Service H24 est une entreprise québécoise d'assistance routière rapide, fiable et disponible 24 h sur 24 : survoltage, déverrouillage de portières, crevaison, livraison d'essence ou remorquage. Un service humain, professionnel et transparent pour vous remettre en route en toute sécurité, à toute heure." },
  { id: 'clicassure', name: 'ClicAssure', domain: 'clicassure.com', url: 'https://www.clicassure.com/', category: 'auto', payment: false, perks: true, color: '#e6f6f4', ink: '#00796b',
    short: { fr: "Comparez les assurances auto, habitation et entreprise.", en: 'Compare car, home and business insurance.' },
    description: "ClicAssure est une plateforme québécoise qui simplifie l'achat d'assurances en ligne. Auto, habitation, entreprise ou véhicule récréatif : vous comparez rapidement les meilleures offres et des courtiers certifiés vous proposent des solutions adaptées, sans engagement, avec un service 100 % gratuit." },
  { id: 'ricos', name: 'Ricos', domain: 'ricos.store', url: 'https://www.ricos.store/', category: 'loisirs', payment: true, perks: true, color: '#e3f4fd', ink: '#0277bd',
    short: { fr: 'Surfs électriques et planches à pagaie.', en: 'Electric surfboards and paddle boards.' },
    description: "Ricos est une entreprise québécoise novatrice, toujours à la recherche de produits actuels de qualité et de technologie supérieure. Les surfboards électriques et les planches à pagaie Ricos en sont la parfaite illustration : des produits de loisir uniques au pouvoir électrisant." },
  { id: 'farmasi', name: 'Farmasi', domain: 'farmasi.ca', url: 'https://www.farmasi.ca/farmasi', category: 'sante', payment: false, perks: true, color: '#fbe9f0', ink: '#c2185b',
    short: { fr: 'Beauté et bien-être à prix accessibles.', en: 'Affordable beauty and wellness.' },
    description: "Farmasi est une marque internationale de beauté et de bien-être aux produits de qualité supérieure et à prix accessibles : soins de la peau, maquillage, parfums et suppléments, formulés selon des standards rigoureux et sans cruauté animale." },
]

/** Boutiques Twist en premier, puis les marchands partenaires. */
export const merchants: Merchant[] = [...twistShops, ...partnerMerchants]

export type Notice = { id: string; kind: 'info' | 'merchant' | 'security'; fr: string; en: string; when: { fr: string; en: string }; unread: boolean }
export const notices: Notice[] = [
  { id: 'n1', kind: 'info', fr: 'Bienvenue dans la nouvelle app TWIST.', en: 'Welcome to the new TWIST app.', when: { fr: "Aujourd'hui", en: 'Today' }, unread: true },
  { id: 'n2', kind: 'merchant', fr: 'Nouveau marchand partenaire : Ricos.', en: 'New partner merchant: Ricos.', when: { fr: 'Cette semaine', en: 'This week' }, unread: true },
  { id: 'n3', kind: 'security', fr: 'Activez la double authentification pour protéger votre compte.', en: 'Turn on two-factor authentication to protect your account.', when: { fr: 'Ce mois-ci', en: 'This month' }, unread: false },
]

/** Ouvre la fiche d'un marchand, même si la page Marchands n'est pas encore affichée. */
let pendingMerchant: string | null = null
export function openMerchant(id: string) {
  pendingMerchant = id
  if (location.hash !== '#marchands') location.hash = 'marchands'
  else dispatchEvent(new CustomEvent('tw:merchant', { detail: id }))
}
export function takePendingMerchant() { const id = pendingMerchant; pendingMerchant = null; return id }
