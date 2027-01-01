export const PORTFOLIO_DATA = {
  profile: {
    name: 'Agustina Ciaponi González',
    title: 'Computer Engineering Student · UPF',
    location: 'Barcelona, Spain',
    email: 'agusciaponi@gmail.com',
    github: 'https://github.com/agusciaponi',
    linkedin: 'https://www.linkedin.com/in/agustinaciaponi/',
  },
  experience: [
    {
      title: 'Brand Promoter, Prada & Lancôme',
      meta: 'Duty Free | August 2026 – September 2026',
      summary:
        'Delivered tailored product consultations, managed stand operations, and monitored stock availability.',
    },
    {
      title: 'Sales Assistant, Lefties / Inditex',
      meta: 'July 2026 – August 2026',
      summary:
        'Coordinated stock replenishment, merchandise organization, and daily store operations.',
    },
    {
      title: 'Event Staff & Brand Representative',
      meta: '2025 – Present',
      companies: 'Coca-Cola, Ron Havana, Jameson Irish Whiskey, Puerto de Indias',
      summary:
        'Represented international brands at large-scale events while managing promotional inventory and team coordination.',
    },
  ],
  projects: [
    {
      id: 'freshai',
      title: 'FreshAI',
      path: '~/Desktop/Projects/FreshAI',
      context: 'Computer Vision + Data Science',
      stack: ['Node.js', 'Gemini API', 'Vanilla JS', 'HTML/CSS', 'Ollama (optional)'],
      links: {
        repo: 'https://github.com/agusciaponi/FreshAI',
        demo: null,
      },
      problem:
        'Reduce household food waste by identifying ingredients quickly and suggesting practical recipes before items spoil.',
      build:
        'Built a computer vision and data-driven ingredient recognition pipeline in Node.js with Gemini API (plus optional local Ollama fallback) and a lightweight Vanilla JS interface.',
      takeaway:
        'Structured prompt outputs and clean API boundaries kept inference latency low and made ingredient matching reliable.',
    },
    {
      id: 'blauedge',
      title: 'BlauEdge',
      path: '~/Desktop/Projects/BlauEdge',
      context: 'HackUPC 2026',
      stack: ['Arduino UNO Q', 'Edge Impulse (FOMO)', 'Python', 'HTML'],
      links: {
        repo: 'https://github.com/emmaaleroux/BlauEdge',
        demo: null,
      },
      problem:
        'Detect and track objects directly on constrained edge hardware without relying on continuous cloud round-trips.',
      build:
        'Developed the Python serial and telemetry bridge connecting Arduino UNO Q running an Edge Impulse (FOMO) model to a live HTML monitoring view.',
      takeaway:
        'Decoupling on-device inference from the Python bridge simplified hardware debugging under hackathon time pressure.',
    },
    {
      id: 'ruralbank',
      title: 'Caixa Enginyers-RuralBank',
      path: '~/Desktop/Projects/Caixa Enginyers-RuralBank',
      context: 'HackathonUAB · NovaX & Caixa Enginyers',
      stack: ['Data Science', 'Data Modeling', 'Scoring Index', 'Routing Logic', 'Dashboard'],
      links: {
        repo: 'https://github.com/agusciaponi/CaixaEnginyers-RuralBank',
        demo: null,
      },
      problem:
        'Help the most isolated rural villages access financial services fairly by quantifying territorial need and operational capacity.',
      build:
        'Applied data science and data modeling to design a composite scoring index and routing logic surfaced in a decision dashboard for Caixa Enginyers.',
      takeaway:
        'Transparent scoring weights made prioritization trade-offs immediately explainable for rural inclusion decisions.',
    },
  ],
  upcoming: [
    {
      id: 'wip-1',
      title: 'ExplícaMe (en desarrollo)',
      note: "Plataforma de aprendizaje basada en inteligencia artificial que aplica el método de 'aprender enseñando'. El usuario explica un concepto a partir de sus propios apuntes y un modelo de lenguaje actúa como estudiante: formula preguntas de seguimiento, detecta lagunas y errores, y evalúa la comprensión de cada concepto. El sistema registra los resultados para mostrar la evolución del aprendizaje e identificar las áreas a reforzar.",
    },
    {
      id: 'wip-2',
      title: 'Coming soon',
      note: 'Coming soon…',
    },
  ],
  education: [
    {
      title: 'B.Sc. in Computer Engineering — Universitat Pompeu Fabra (UPF)',
      period: '2024 – Present',
      details: 'Core foundations in algorithms, systems, software engineering, and applied AI.',
    },
    {
      title: 'Cambridge C1 Advanced (CAE)',
      period: 'Certified C1',
      details: 'Full professional proficiency for technical documentation, teamwork, and presentations.',
    },
  ],
  skills: {
    Core: ['Python', 'C', 'C++', 'Java', 'SQL', 'HTML/CSS/JS'],
    'AI & Data': ['Edge Impulse (FOMO)', 'Gemini API', 'Data Modeling & Scoring'],
    'Systems & Tools': ['Arduino UNO Q', 'Node.js', 'Linux', 'Git', 'DevOps', 'MATLAB'],
  },
  updates: [
    {
      id: 'microsoft-visit',
      date: '10/2026',
      sortKey: '2026-10',
      title: 'EHub x Microsoft Visit',
      url: 'https://www.linkedin.com/feed/update/urn:li:activity:7521710260865277953/',
      summary:
        "Visit to Microsoft with Engineering Hub, focused on teamwork, diverse roles in tech, and Microsoft's role in AI.",
      attachments: ['./images/microsoft.jpeg'],
    },
    {
      id: 'danone-stem-2025',
      date: '11/2025',
      sortKey: '2025-11',
      title: 'Danone x STEM Women Congress – Data Innovation Challenge Hackathon 2025',
      url: 'https://www.linkedin.com/feed/update/urn:li:activity:7398668384621527040/',
      summary:
        'Winning team at CosmoCaixa Barcelona cleaning and structuring an e-commerce dataset and analyzing consumer reviews for actionable recommendations to Danone.',
      attachments: ['./images/hackathonDANONE.jpeg'],
    },
  ],
  lofiTracks: [
    { id: 'track-1', title: 'Midnight CRT Loop', file: './audio/track-1.mp3' },
    { id: 'track-2', title: 'Porcelain Rain', file: './audio/track-2.mp3' },
    { id: 'track-3', title: 'Campus Late Night', file: './audio/track-3.mp3' },
  ],
};

export const portfolioData = {
  experience: { title: 'Experience' },
  projects: { title: 'Projects' },
  education: { title: 'Education' },
  skills: { title: 'Skills' },
  contact: { title: 'Contact' },
};
