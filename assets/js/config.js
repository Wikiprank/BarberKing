/**
 * ============================================================
 *  CONFIGURACIÓN CENTRAL — BARBERKING
 * ============================================================
 *  Edita este archivo con los datos reales de tu barbería.
 *  Cualquier cambio aquí se refleja automáticamente en toda la web
 *  y en los mensajes de WhatsApp y correo electrónico.
 */

window.BARBER_CONFIG = {
  // ── Identidad de la Barbería ─────────────────────────────
  brandName: "BarberKing",
  brandUpper: "BARBER",
  brandAccent: "KING",
  brandSubtitle: "ESCOBAR",
  tagline: "Alta Barbería Futurista & Precisión Real",
  address: "Urbanización La Carucieña, Av. 2, Sector 2, esquina Calle 7",
  city: "Barquisimeto",
  // Coordenadas exactas del local (se usan para Google Maps y datos SEO)
  location: { lat: 10.033776, lng: -69.360216 },
  hoursLabel: "Mar – Dom · 10:00 AM – 9:00 PM",
  currency: "$",
  currencyCode: "USD",

  // ── Datos del DUEÑO (recibe alertas de cada nueva cita) ──
  // Número con código de país, SOLO dígitos (sin +, espacios ni guiones)
  // Ejemplos: Colombia 573001234567 | México 5215512345678 | Venezuela 584121234567 | USA/RD 18095550199 | España 34612345678
  owner: {
    name: "Dueño BarberKing",
    whatsapp: "18095550199",
    email: "dueno@barberking.com",
    displayPhone: "+1 (809) 555-0199"
  },

  // ── Horario operativo para el agendamiento ───────────────
  schedule: {
    // Días cerrados: 0=Dom, 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb
    closedDays: [1],
    openHour: 10,
    closeHour: 21,
    slotIntervalMinutes: 30,
    maxAdvanceDays: 30
  },

  // ── Recordatorios automáticos (Worker + cron + D1) ──────
  reminders: {
    appointmentEnabled: true,   // recordatorio cuando le toca la cita
    leadMinutes: 0,             // 0 = a la hora exacta; ej. 60 = 1 hora antes
    haircutEnabled: true,       // recordatorio para volver a cortarse el pelo
    haircutDays: 21,            // días después de la cita (3 semanas por defecto)
    haircutHour: 10,            // hora local (0-23) para enviar el aviso de corte
    timezoneOffsetMinutes: -240 // zona horaria de la barbería (RD = UTC-4)
  },

  // ── Backend en la nube (Cloudflare Worker + D1) ──────────
  // Worker desplegado: sirve el sitio y guarda reservas, catálogo y ajustes en D1.
  // Déjalo vacío para usar la API del mismo dominio (Worker o PHP).
  backendUrl: "https://barberking.bqto.workers.dev",

  // ── Envío real de CORREOS desde el navegador (EmailJS GRATIS) ─
  emailjs: {
    enabled: false,
    publicKey: "",
    serviceId: "",
    clientTemplateId: "",
    ownerTemplateId: ""
  },

  // ── Webhook opcional para WhatsApp automático desde navegador ──
  whatsappWebhook: {
    enabled: false,
    url: ""
  },

  // ── Catálogo de Servicios ────────────────────────────────
  services: [
    {
      id: "crown-fade",
      name: "Crown Fade Signature",
      category: "Corte",
      price: 25,
      duration: 45,
      image: "images/service-fade.webp",
      badge: "Favorito",
      description:
        "Degradado milimétrico adaptado a tu fisonomía, perfilado con navaja de titanio, lavado refrescante y acabado mate."
    },
    {
      id: "ritual-barba",
      name: "Esculpido & Vapor Real",
      category: "Barba",
      price: 20,
      duration: 30,
      image: "images/service-beard.webp",
      badge: "Ritual",
      description:
        "Diseño simétrico de barba con toalla caliente aromática, vapor purificante, aceites botánicos y sellado con bálsamo."
    },
    {
      id: "experiencia-king",
      name: "Experiencia BarberKing",
      category: "VIP Total",
      price: 48,
      duration: 75,
      image: "images/service-vip.webp",
      badge: "All-Inclusive",
      description:
        "Corte Signature + Ritual de Barba + mascarilla negra, fototerapia calmante, masaje craneal y bebida de cortesía."
    },
    {
      id: "color-diseno",
      name: "Platinado & Diseño",
      category: "Editorial",
      price: 55,
      duration: 90,
      image: "images/service-color.webp",
      badge: "Exclusivo",
      description:
        "Coloración controlada con protector capilar, matiz silver contemporáneo y líneas geométricas de alta precisión."
    }
  ],

  // ── Equipo de Barberos ───────────────────────────────────
  barbers: [
    {
      id: "mateo-vega",
      name: "Mateo Vega",
      role: "Master Barber & Director",
      experience: "9 años de trayectoria",
      rating: "4.9",
      reviews: 312,
      image: "images/barber-1.webp",
      specialties: ["Skin Fade", "Diseño Geométrico", "Visagismo"]
    },
    {
      id: "valeria-kruz",
      name: "Valeria Kruz",
      role: "Color & Styling Specialist",
      experience: "7 años de trayectoria",
      rating: "5.0",
      reviews: 248,
      image: "images/barber-2.webp",
      specialties: ["Platinado", "Tijera Editorial", "Ritual Barba"]
    },
    {
      id: "cualquiera",
      name: "Primer Disponible",
      role: "Asignación Inteligente",
      experience: "Sin tiempo de espera",
      rating: "4.9",
      reviews: 560,
      image: "images/hero-barbershop.webp",
      specialties: ["Cupo Inmediato", "Todos los Servicios", "Calidad King"]
    }
  ]
};
