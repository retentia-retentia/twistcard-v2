import { BadgeCheck, Banknote, Car, HandCoins, Plane, Sparkles, type LucideIcon } from 'lucide-react'
import { contact } from './data'
import territoireRoutier from './assets/benefits/territoire-assistance-routiere.webp'

/*
  Avantages de la carte TWIST.
  - Chaque avantage apparaît comme une carte dans la section Récompenses.
  - S'il a un `slug` et une `page`, la carte devient cliquable et ouvre #avantages/<slug>.
  Pour ajouter la page d'un avantage : lui donner un slug et remplir `page` (FR fait foi, EN = traduction).

  Texte enrichi (champ `Txt`) :
    **gras**            -> texte en gras
    [libellé](lien)     -> lien (#route interne, tel:, mailto: ou https://)
*/

export type Txt = { fr: string; en: string }

export type Block =
  | { kind: 'p'; text: Txt }
  | { kind: 'h2'; text: Txt; id?: string }
  | { kind: 'image'; src: string; alt: Txt; caption?: Txt }
  | { kind: 'list'; items: Txt[] }

export type BenefitPage = {
  /** Corps de la page, dans l'ordre. */
  blocks: Block[]
  /** Questions fréquentes (affichées en accordéon). */
  faq?: { q: Txt; a: Block[] }[]
  /** Encadré de fin (ex. joindre un agent). */
  footer?: Txt[]
}

export type Benefit = {
  slug?: string
  icon: LucideIcon
  /** Dégradé Tailwind de la tuile d'icône. */
  tone: string
  title: Txt
  summary: Txt
  page?: BenefitPage
}

const p = (fr: string, en: string): Block => ({ kind: 'p', text: { fr, en } })
const L = (fr: string, en: string): Txt => ({ fr, en })

const DOCS = '#documents'
const TEL_ROUTE = 'tel:+14188764729,124'
const agentPhone = `[${contact.phone}](${contact.phoneHref})`
const agentMail = `[${contact.email}](mailto:${contact.email})`

const assistanceRoutiere: BenefitPage = {
  blocks: [
    p(
      'Une assistance de remorquage de 50 km ou moins est offerte sans frais, une fois par année d’adhésion (non cumulable), à l’intérieur du territoire couvert par notre partenaire de remorquage dans la région de la ville de Québec. **Si la distance du remorquage excède 50 km, les frais excédentaires seront à votre charge.**',
      'Towing assistance of 50 km or less is offered free of charge, once per membership year (non-cumulative), within the territory covered by our towing partner in the Québec City region. **If the towing distance exceeds 50 km, the excess charges will be your responsibility.**',
    ),
    { kind: 'h2', id: 'territoire-couvert', text: L('Territoire couvert', 'Covered territory') },
    { kind: 'image', src: territoireRoutier, alt: L('Carte du territoire couvert par notre partenaire de remorquage dans la région de la ville de Québec', 'Map of the territory covered by our towing partner in the Québec City region') },
    p(
      `**En dehors du territoire couvert, si vous faites appel à un service de remorquage non affilié, un crédit annuel maximal de 175 $ porté à votre compte** pourra être accordé sur présentation d’une preuve de paiement valide, et ce, une fois par année d’adhésion (non cumulable), sous réserve des conditions applicables. Pour nous soumettre une réclamation d’un remorquage effectué en dehors du territoire couvert, veuillez déposer les documents requis (preuve de paiement) en cliquant ici : [Déposer mes documents](${DOCS}).`,
      `**Outside the covered territory, if you use a non-affiliated towing service, a maximum annual credit of $175 applied to your account** may be granted upon presentation of valid proof of payment, once per membership year (non-cumulative), subject to the applicable conditions. To submit a claim for towing done outside the covered territory, please upload the required documents (proof of payment) by clicking here: [Upload my documents](${DOCS}).`,
    ),
    p(
      `**Pour utiliser le service d’assistance routière à l’intérieur du territoire couvert, veuillez contacter notre service à la clientèle au [418-876-4729, poste 124](${TEL_ROUTE}).**`,
      `**To use the roadside assistance service within the covered territory, please contact our customer service at [418-876-4729, ext. 124](${TEL_ROUTE}).**`,
    ),
    p(
      '**Pour utiliser le service d’assistance routière à l’extérieur du territoire couvert, vous devez contacter un service de remorquage disponible dans votre région.**',
      '**To use roadside assistance outside the covered territory, you must contact a towing service available in your area.**',
    ),
  ],
  faq: [
    {
      q: L('À quel numéro de téléphone dois-je contacter le service d’assistance routière à l’intérieur du territoire couvert?', 'What phone number should I call for roadside assistance within the covered territory?'),
      a: [p(
        `Pour utiliser le service d’assistance routière à l’intérieur du territoire couvert, veuillez contacter notre service à la clientèle au [418-876-4729, poste 124](${TEL_ROUTE}).`,
        `To use the roadside assistance service within the covered territory, please contact our customer service at [418-876-4729, ext. 124](${TEL_ROUTE}).`,
      )],
    },
    {
      q: L('Est-ce que le véhicule doit absolument être enregistré à mon nom pour pouvoir utiliser cet avantage?', 'Does the vehicle have to be registered in my name to use this benefit?'),
      a: [p(
        'Non, le véhicule n’a pas nécessairement besoin d’être immatriculé à votre nom. Vous devez toutefois être présent sur les lieux au moment du remorquage pour pouvoir bénéficier de cet avantage.',
        'No, the vehicle does not necessarily need to be registered in your name. However, you must be present on site at the time of the tow to benefit from this perk.',
      )],
    },
    {
      q: L('Le service est-il disponible 24/7?', 'Is the service available 24/7?'),
      a: [p(
        'Oui, le service est disponible 24h/24 et 7j/7 dans la région de la ville de Québec desservie par notre partenaire. Pour vérifier si votre secteur est couvert, veuillez-vous référer à la section [Territoire couvert](#avantages/assistance-routiere/territoire-couvert) présentée ci-haut. Pour les régions situées à l’extérieur de notre zone de desserte, les modalités peuvent varier.',
        'Yes, the service is available 24 hours a day, 7 days a week in the Québec City region served by our partner. To check whether your area is covered, please refer to the [Covered territory](#avantages/assistance-routiere/territoire-couvert) section above. For regions outside our service area, terms may vary.',
      )],
    },
    {
      q: L('Que se passe-t-il si le remorquage dépasse 50 km?', 'What happens if the tow exceeds 50 km?'),
      a: [p(
        'Si la distance excède 50 km, les frais supplémentaires seront à votre charge, selon les tarifs de notre partenaire de remorquage. Les tarifs, notamment ceux par KM, peuvent varier selon votre type de véhicule, l’achalandage et l’endroit où vous êtes situés.',
        'If the distance exceeds 50 km, the additional charges will be your responsibility, at our towing partner’s rates. Rates, including per-km rates, may vary depending on your type of vehicle, demand and where you are located.',
      )],
    },
    {
      q: L('Est-ce que les 50 km couvrent l’aller seulement ou l’aller-retour du remorqueur?', 'Do the 50 km cover the tow truck’s one-way trip only, or the round trip?'),
      a: [p(
        'Les kilomètres de remorquage sont calculés à partir du lieu où se trouve votre véhicule jusqu’à sa destination.',
        'Towing kilometres are calculated from where your vehicle is located to its destination.',
      )],
    },
    {
      q: L('Comment savoir si je suis à l’intérieur du territoire couvert?', 'How do I know if I am within the covered territory?'),
      a: [p(
        'Pour savoir si vous êtes à l’intérieur du territoire couvert, veuillez-vous référer à la section [Territoire couvert](#avantages/assistance-routiere/territoire-couvert) présentée ci-haut.',
        'To find out whether you are within the covered territory, please refer to the [Covered territory](#avantages/assistance-routiere/territoire-couvert) section above.',
      )],
    },
    {
      q: L('Comment fonctionne le crédit annuel maximal de 175 $ en dehors du territoire couvert?', 'How does the maximum annual credit of $175 outside the covered territory work?'),
      a: [p(
        `Si vous faites appel à un service de remorquage non affilié en dehors du territoire couvert, vous pouvez obtenir un crédit annuel maximal de 175 $. Ce crédit s’applique à votre compte, sur présentation d’une preuve de paiement valide (sous certaines conditions). Ce crédit est valide une fois par année d’adhésion et n’est pas cumulable. Il ne peut donc pas être jumelé avec l’assistance routière de 50 km et moins avec notre partenaire de remorquage si vous dépassez le territoire couvert. Si votre solde actuel est de 0 $, celui-ci deviendra alors un solde créditeur de 175 $, ce qui signifie que vous disposerez d’un crédit de 175 $. Pour soumettre une réclamation, vous devez nous partager les documents requis en cliquant ici : [Déposer mes documents](${DOCS}).`,
        `If you use a non-affiliated towing service outside the covered territory, you can obtain a maximum annual credit of $175. This credit is applied to your account upon presentation of valid proof of payment (under certain conditions). The credit is valid once per membership year and is non-cumulative. It therefore cannot be combined with the 50 km or less roadside assistance from our towing partner if you go beyond the covered territory. If your current balance is $0, it will become a credit balance of $175, which means you will have a $175 credit. To submit a claim, you must share the required documents with us by clicking here: [Upload my documents](${DOCS}).`,
      )],
    },
    {
      q: L('Qu’est-ce que l’assistance routière peut couvrir?', 'What can roadside assistance cover?'),
      a: [{ kind: 'list', items: [
        L('Batterie à plat (selon votre type de véhicule)', 'Dead battery (depending on your type of vehicle)'),
        L('Crevaison', 'Flat tire'),
        L('Déverrouillage de porte', 'Door unlocking'),
        L('Remorquage après un accident', 'Towing after an accident'),
        L('Enlisement', 'Getting unstuck'),
        L('Livraison d’essence', 'Fuel delivery'),
      ] }],
    },
    {
      q: L('Est-ce qu’il y a des exclusions?', 'Are there any exclusions?'),
      a: [p(
        'À l’intérieur du territoire couvert, la seule exclusion avec notre partenaire de remorquage est un véhicule dans un stationnement sous-terrain.',
        'Within the covered territory, the only exclusion with our towing partner is a vehicle in an underground parking lot.',
      )],
    },
  ],
  footer: [
    L('**Vous aimeriez discuter avec un agent?**', '**Would you like to speak with an agent?**'),
    L(`**Appelez-nous au ${agentPhone} ou écrivez-nous au ${agentMail}**`, `**Call us at ${agentPhone} or email us at ${agentMail}**`),
  ],
}

export const benefits: Benefit[] = [
  { icon: Banknote, tone: 'from-twist-orange to-[#ffb547]', title: L('Remise en argent', 'Cash back'), summary: L('Recevez un pourcentage de vos achats en ligne. Chaque achat compte.', 'Get a percentage of your online purchases back. Every purchase counts.') },
  { icon: Sparkles, tone: 'from-twist-magenta to-[#ff5aa5]', title: L('Points fidélité', 'Loyalty points'), summary: L('Cumulez des points et échangez-les contre des récompenses et des privilèges exclusifs.', 'Collect points and redeem them for rewards and exclusive perks.') },
  { icon: Plane, tone: 'from-[#d63384] to-plum-500', title: L('Avantage voyage', 'Travel perks'), summary: L('Voyagez l’esprit tranquille grâce à des privilèges pensés pour vos déplacements.', 'Travel with peace of mind thanks to perks designed for your trips.') },
  { slug: 'assistance-routiere', icon: Car, tone: 'from-plum-500 to-plum-700', title: L('Assistance routière', 'Roadside assistance'), summary: L('Une aide rapide en cas de pépin sur la route.', 'Fast help if something goes wrong on the road.'), page: assistanceRoutiere },
  { icon: HandCoins, tone: 'from-[#f06d2f] to-twist-magenta', title: L('Avance de fonds', 'Cash advance'), summary: L('Accédez à votre argent quand vous en avez réellement besoin.', 'Access your money when you really need it.') },
  { icon: BadgeCheck, tone: 'from-emerald-500 to-teal-600', title: L('Sans enquête de crédit', 'No credit check'), summary: L('Aucune vérification de votre dossier : obtenez votre carte sans stress ni jugement.', 'No credit file check: get your card with no stress and no judgment.') },
]

/** Avantages qui ont une page détaillée. */
export const benefitPages = benefits.filter((b): b is Benefit & { slug: string; page: BenefitPage } => !!b.slug && !!b.page)
export const findBenefit = (slug: string | null) => benefitPages.find(b => b.slug === slug) ?? null
export const benefitHref = (slug: string) => `#avantages/${slug}`
