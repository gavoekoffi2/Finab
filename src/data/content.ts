export const siteConfig = {
  name: "FINAB la solution",
  tagline: "La résurrection financière au service de votre avenir",
  description:
    "FINAB la solution – Éducation financière, assurances, déclarations d'impôts, formation et recrutement au Canada, en Afrique et en Haïti.",
  phone: "+1 (263) 552-7737",
  email: "info@finablasolution.cloud",
  whatsapp: "https://wa.me/12635527737",
  address: "Montréal, QC, Canada",
  recruitmentUrl: "https://finabrecrutement.com",
  ceo: "Abraham Koffi AKPOBI",
  social: {
    facebook: "https://www.facebook.com/finablasolution",
    linkedin: "https://www.linkedin.com/company/finablasolution",
    instagram: "https://www.instagram.com/finablasolution",
  },
};

export const navigation = [
  { label: "Accueil", href: "/" },
  { label: "Nos Produits", href: "/produits" },
  { label: "Services", href: "/services" },
  { label: "Devenir conseiller", href: "/programme-futurs-conseillers" },
  { label: "FINAB Afrique", href: "/afrique/recrutement" },
  { label: "Coordination Médicale", href: "/coordination-medicale" },
  { label: "À propos", href: "/a-propos" },
  { label: "Actualités", href: "/actualites" },
  { label: "Contact", href: "/contact" },
  { label: "Réclamations", href: "/reclamations" },
];

export const heroSlides = [
  {
    id: 1,
    title: "Produits Canada",
    subtitle: "Éducation financière, déclarations d'impôts et accompagnement personnalisé",
    color: "#1B3A5C",
    icon: "🍁",
  },
  {
    id: 2,
    title: "Produits Afrique & Haïti",
    subtitle: "Solutions d'assurance et services financiers adaptés à vos besoins",
    color: "#D4A843",
    icon: "🌍",
  },
  {
    id: 3,
    title: "Recrutement & Formation",
    subtitle: "Développez vos compétences et trouvez les meilleures opportunités",
    color: "#2A5580",
    icon: "🎓",
  },
  {
    id: 4,
    title: "Logiciel PRO WhatsApp",
    subtitle: "Optimisez votre communication professionnelle avec notre solution dédiée",
    color: "#B8922E",
    icon: "💬",
  },
];

export const productsCanada = [
  {
    id: "education-financiere",
    title: "Éducation financière",
    description:
      "Apprenez à gérer vos finances personnelles, à investir intelligemment et à bâtir un patrimoine durable. Nos programmes sont conçus pour tous les niveaux.",
    features: [
      "Gestion budgétaire personnalisée",
      "Stratégies d'investissement",
      "Planification de la retraite",
      "Optimisation fiscale",
    ],
  },
  {
    id: "declarations-impots",
    title: "Déclarations d'impôts",
    description:
      "Service complet de préparation et production de déclarations de revenus pour particuliers et entreprises. Maximisez vos remboursements en toute conformité.",
    features: [
      "Déclarations particuliers & entreprises",
      "Optimisation des crédits d'impôt",
      "Accompagnement personnalisé",
      "Suivi post-déclaration",
    ],
  },
  {
    id: "formation-recrutement",
    title: "Formation & Recrutement",
    description:
      "Programmes de formation professionnelle et services de recrutement pour les nouveaux arrivants et les entreprises canadiennes.",
    features: [
      "Formation en compétences professionnelles",
      "Aide à la recherche d'emploi",
      "Recrutement international",
      "Intégration professionnelle",
    ],
  },
];

export const productsAfrica = [
  {
    id: "assurance-vie",
    title: "Assurance Vie",
    description:
      "Protégez votre famille avec nos solutions d'assurance vie adaptées au contexte africain et haïtien.",
    features: ["Protection familiale", "Épargne à long terme", "Capital décès garanti", "Primes flexibles"],
  },
  {
    id: "assurance-sante",
    title: "Assurance Santé",
    description:
      "Accédez à des soins de qualité grâce à nos couvertures santé complètes et abordables.",
    features: [
      "Couverture hospitalisation",
      "Soins ambulatoires",
      "Médicaments inclus",
      "Réseau de partenaires santé",
    ],
  },
  {
    id: "micro-assurance",
    title: "Micro-assurance",
    description:
      "Des solutions d'assurance accessibles pour les travailleurs indépendants et les petites entreprises.",
    features: [
      "Primes très abordables",
      "Souscription simplifiée",
      "Indemnisation rapide",
      "Adapté aux revenus variables",
    ],
  },
  {
    id: "assurance-voyage",
    title: "Assurance Voyage",
    description:
      "Voyagez l'esprit tranquille avec une couverture complète pour vos déplacements internationaux.",
    features: [
      "Frais médicaux à l'étranger",
      "Rapatriement sanitaire",
      "Bagages & annulation",
      "Assistance 24h/24",
    ],
  },
  {
    id: "epargne-investissement",
    title: "Épargne & Investissement",
    description:
      "Faites fructifier votre argent avec nos produits d'épargne et d'investissement sécurisés.",
    features: [
      "Taux compétitifs",
      "Capital garanti",
      "Retraits flexibles",
      "Conseil en investissement",
    ],
  },
];

export const testimonials = [
  {
    name: "Marie-Claire D.",
    location: "Montréal, Canada",
    text: "Grâce à FINAB, j'ai enfin compris comment gérer mes finances et optimiser mes impôts. Le service est professionnel et l'équipe est très à l'écoute.",
    rating: 5,
  },
  {
    name: "Jean-Baptiste K.",
    location: "Lomé, Togo",
    text: "L'assurance santé de FINAB m'a permis de couvrir toute ma famille à un prix abordable. Je recommande vivement leurs services en Afrique.",
    rating: 5,
  },
  {
    name: "Sophie L.",
    location: "Port-au-Prince, Haïti",
    text: "Le processus de déclaration d'impôts a été simplifié grâce à leur accompagnement. Très satisfaite du résultat et du professionnalisme.",
    rating: 5,
  },
  {
    name: "Amadou S.",
    location: "Abidjan, Côte d'Ivoire",
    text: "FINAB m'a aidé à trouver une formation adaptée et un emploi au Canada. Un vrai tremplin pour ma carrière internationale.",
    rating: 4,
  },
];

export const newsArticles = [
  {
    id: "education-financiere-2025",
    title: "L'éducation financière : clé de la prospérité en 2025",
    excerpt:
      "Découvrez pourquoi l'éducation financière est devenue un pilier essentiel pour la réussite économique des communautés africaines et caribéennes.",
    date: "2025-03-15",
    category: "Éducation",
    image: "/images/photos/education-financiere-2025-632640.jpg",
  },
  {
    id: "partenariat-afrique",
    title: "FINAB étend ses services en Afrique de l'Ouest",
    excerpt:
      "Nouveau partenariat stratégique pour offrir des solutions d'assurance et de micro-finance dans cinq nouveaux pays.",
    date: "2025-02-28",
    category: "Expansion",
    image: "/images/photos/partenariat-afrique-620699.jpg",
  },
  {
    id: "impots-canada-guide",
    title: "Guide complet : Déclarations d'impôts au Canada pour les nouveaux arrivants",
    excerpt:
      "Tout ce que vous devez savoir pour votre première déclaration de revenus au Canada. Conseils, délais et erreurs à éviter.",
    date: "2025-01-20",
    category: "Fiscalité",
    image: "/images/photos/impots-au-canada-37955e.jpg",
  },
  {
    id: "recrutement-international",
    title: "Recrutement international : les secteurs qui embauchent au Canada",
    excerpt:
      "Les opportunités d'emploi pour les travailleurs qualifiés venant d'Afrique et d'Haïti sont en forte croissance.",
    date: "2024-12-10",
    category: "Recrutement",
    image: "/images/photos/recrutement-international-4e56a5.jpg",
  },
];

export const whyUs = [
  {
    title: "Expertise multicontinentale",
    description: "Présents au Canada, en Afrique et en Haïti, nous comprenons les réalités de chaque marché.",
    icon: "globe",
  },
  {
    title: "Accompagnement personnalisé",
    description: "Chaque client bénéficie d'un suivi sur mesure adapté à sa situation et ses objectifs.",
    icon: "users",
  },
  {
    title: "Solutions accessibles",
    description: "Des produits conçus pour être abordables sans compromettre la qualité du service.",
    icon: "shield",
  },
  {
    title: "Équipe qualifiée",
    description: "Des professionnels certifiés et passionnés, dédiés à votre réussite financière.",
    icon: "award",
  },
];

export const chatbotFAQ = [
  {
    question: "Quels services proposez-vous au Canada ?",
    answer:
      "Au Canada, nous offrons l'éducation financière, la déclaration d'impôts, et des services de formation et recrutement. Souhaitez-vous en savoir plus sur l'un de ces services ?",
  },
  {
    question: "Quels services proposez-vous en Afrique et Haïti ?",
    answer:
      "En Afrique et Haïti, nous proposons l'assurance vie, l'assurance santé, la micro-assurance, l'assurance voyage, et des produits d'épargne & investissement.",
  },
  {
    question: "Comment faire une déclaration d'impôts ?",
    answer:
      "Pour votre déclaration d'impôts, vous pouvez nous contacter directement ou demander un service via notre espace client. Nous vous accompagnons de A à Z.",
  },
  {
    question: "Comment joindre un conseiller ?",
    answer:
      "Vous pouvez nous joindre par téléphone au +1 (263) 552-7737, par email à info@finablasolution.cloud, ou via WhatsApp. Vous pouvez aussi utiliser notre formulaire de contact.",
  },
  {
    question: "Qui est le fondateur de FINAB ?",
    answer:
      "FINAB a été fondé par Abraham Koffi AKPOBI, un visionnaire engagé pour la résurrection financière des communautés africaines et caribéennes.",
  },
  {
    question: "Comment soumettre une réclamation ?",
    answer:
      "Rendez-vous sur notre page Réclamations, remplissez le formulaire en décrivant votre situation et joignez tout document utile. Notre équipe vous répondra sous 48h.",
  },
];

export const quizQuestions = [
  {
    question: "Où résidez-vous principalement ?",
    options: [
      { label: "Canada", value: "canada" },
      { label: "Afrique", value: "afrique" },
      { label: "Haïti", value: "haiti" },
      { label: "Autre", value: "autre" },
    ],
  },
  {
    question: "Quel est votre besoin principal ?",
    options: [
      { label: "Gestion financière / Impôts", value: "finance" },
      { label: "Assurance (vie, santé, voyage)", value: "assurance" },
      { label: "Formation / Emploi", value: "emploi" },
      { label: "Épargne / Investissement", value: "epargne" },
    ],
  },
  {
    question: "Quel est votre budget mensuel pour ce service ?",
    options: [
      { label: "Moins de 50$", value: "low" },
      { label: "50$ - 200$", value: "mid" },
      { label: "200$ - 500$", value: "high" },
      { label: "Je ne sais pas encore", value: "unknown" },
    ],
  },
];

export const stats = [
  { value: "2000+", label: "Clients accompagnés" },
  { value: "3", label: "Continents couverts" },
  { value: "15+", label: "Services proposés" },
  { value: "98%", label: "Taux de satisfaction" },
];

export const aboutContent = {
  mission:
    "FINAB la solution a pour mission d'offrir des services financiers accessibles et de qualité aux communautés africaines, caribéennes et canadiennes. Nous croyons que chaque individu mérite un accompagnement professionnel pour atteindre la stabilité et la prospérité financière.",
  vision:
    "Devenir le pont financier de référence entre le Canada, l'Afrique et les Caraïbes, en rendant les services financiers accessibles à tous, partout.",
  values: [
    {
      title: "Intégrité",
      description: "Nous agissons avec transparence et honnêteté dans toutes nos interactions.",
    },
    {
      title: "Accessibilité",
      description: "Nos solutions sont conçues pour être accessibles au plus grand nombre.",
    },
    {
      title: "Excellence",
      description: "Nous visons l'excellence dans chaque service que nous offrons.",
    },
    {
      title: "Solidarité",
      description: "Nous croyons en la force de la communauté et de l'entraide.",
    },
  ],
  history:
    "Fondée par Abraham Koffi AKPOBI, FINAB la solution est née de la volonté de créer un pont entre le Canada et les communautés africaines et caribéennes. Face aux défis financiers rencontrés par les diasporas, FINAB propose des solutions adaptées qui tiennent compte des réalités de chaque continent. Depuis sa création, l'entreprise n'a cessé de croître, ajoutant constamment de nouveaux services pour répondre aux besoins de ses clients.",
};

// Photos associées aux produits (réutilisées sur l'accueil, la page Produits et les Services)
export const productImages: Record<string, { src: string; alt: string }> = {
  "education-financiere": {
    src: "/images/finab/education-financiere-couple.jpg",
    alt: "Éducation financière – conseillère FINAB expliquant un budget à un couple",
  },
  "declarations-impots": {
    src: "/images/finab/declaration-impots-canada.jpg",
    alt: "Déclaration d'impôts au Canada – consultation avec un spécialiste",
  },
  "formation-recrutement": {
    src: "/images/finab/formation-professionnelle-adultes.jpg",
    alt: "Formation et recrutement – adultes en formation professionnelle",
  },
  "assurance-vie": {
    src: "/images/finab/assurance-vie-famille.jpg",
    alt: "Assurance vie – une famille africaine protégée et sereine",
  },
  "assurance-sante": {
    src: "/images/finab/assurance-sante-famille-afrique.jpg",
    alt: "Assurance santé en Afrique et en Haïti – médecin avec une mère et son enfant",
  },
  "micro-assurance": {
    src: "/images/finab/micro-assurance-commercante-afrique.jpg",
    alt: "Micro-assurance – commerçante africaine dans sa boutique de tissus",
  },
  "assurance-voyage": {
    src: "/images/assurance-voyage.jpg",
    alt: "Assurance Voyage - Voyager en toute sérénité",
  },
  "epargne-investissement": {
    src: "/images/finab/epargne-investissement-afrique.jpg",
    alt: "Épargne et investissement en Afrique et en Haïti",
  },
};

// Photos des articles d'actualité
export const newsImages: Record<string, string> = {
  "education-financiere-2025": "/images/finab/education-financiere-jeunes.jpg",
  "partenariat-afrique": "/images/finab/croissance-entrepreneurs-africains.jpg",
  "impots-canada-guide": "/images/finab/nouvel-arrivant-montreal.jpg",
  "recrutement-international": "/images/finab/recrutement-services-financiers.jpg",
};
