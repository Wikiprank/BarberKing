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
    haircutDays: 28,            // días después de la cita (~1 mes por defecto)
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
      id: "degradado-clasico",
      name: "Degradado",
      category: "Degradado",
      price: 7,
      duration: 45,
      image: "images/service-fade.webp",
      badge: "Favorito",
      description:
        "Degradado limpio y progresivo a máquina y navaja, adaptado a tu rostro con un acabado definido que aguanta semanas."
    },
    {
      id: "degradado-diseno",
      name: "Degradado con Diseño",
      category: "Degradado & Arte",
      price: 10,
      duration: 60,
      image: "images/service-vip.webp",
      badge: "Diseño",
      description:
        "Degradado a máquina y navaja combinado con líneas geométricas, tribales o diseños a mano alzada con contraste marcado."
    },
    {
      id: "corte-clasico",
      name: "Corte Clásico",
      category: "Corte",
      price: 7,
      duration: 30,
      image: "images/service-clasico.webp",
      badge: "Clásico",
      description:
        "Corte con tijera y máquina de proporciones clásicas, contornos limpios en cuello y patillas, y peinado prolijo."
    },
    {
      id: "platinados",
      name: "Platinados",
      category: "Platinado",
      price: 60,
      duration: 90,
      image: "images/service-color.webp",
      badge: "Exclusivo",
      description:
        "Decoloración controlada con protector capilar y matiz silver o blanco platinado uniforme sin maltratar el cabello."
    },
    {
      id: "colorimetria",
      name: "Colorimetría",
      category: "Color",
      price: 55,
      duration: 90,
      image: "images/barber-2.webp",
      badge: "Color",
      description:
        "Coloración profesional, neutralización de subtonos y tonos a medida con acabado brillante y duradero."
    },
    {
      id: "barba",
      name: "Barba",
      category: "Barba",
      price: 5,
      duration: 30,
      image: "images/service-beard.webp",
      badge: "Perfilado",
      description:
        "Perfilado y rebaje de barba a máquina y navaja con simetría limpia en mejillas, bigote y contorno del cuello."
    }
  ],

  // ── Equipo de Barberos ───────────────────────────────────
  barbers: [
    {
      id: "mateo-vega",
      name: "Josue Escobar",
      role: "Master Barber & Director",
      experience: "9 años de trayectoria",
      rating: "4.9",
      reviews: 312,
      image: "images/josue-escobar.webp",
      specialties: ["Degradados", "Diseños", "Corte Clásico", "Barba"]
    },
    {
      id: "valeria-kruz",
      name: "Valeria Kruz",
      role: "Color & Styling Specialist",
      experience: "7 años de trayectoria",
      rating: "5.0",
      reviews: 248,
      image: "images/barber-2.webp",
      specialties: ["Platinados", "Colorimetría", "Diseños"]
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
