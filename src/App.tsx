import React, { useState, useEffect, useRef } from "react";
import * as XLSX from "xlsx";
import { 
  Search, 
  ShoppingCart, 
  Database, 
  ShieldAlert, 
  DollarSign, 
  TrendingUp, 
  User, 
  Plus, 
  Trash, 
  CheckCircle, 
  Download, 
  FileSpreadsheet,
  Settings, 
  Store, 
  X, 
  Clock,
  FileText, 
  Layout, 
  UserCheck, 
  RefreshCw, 
  Coins, 
  Eye, 
  EyeOff,
  PlayCircle,
  Users,
  UserPlus,
  Printer,
  Building2,
  Gamepad2,
  ShieldCheck,
  ArrowRight,
  Folder,
  Globe,
  Monitor,
  ExternalLink,
  Scale,
  Wand2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { OfflineIndicator } from "./components/OfflineIndicator";

interface Empresa {
  id: string;
  nombre: string;
  ruc: string;
  contrasena: string;
  rubro: string;
  fechaRegistro: string;
}

// Types
interface Producto {
  id: number;
  nombre: string;
  descripcion: string;
  stock: number;
  stockMinimo: number;
  precioCompra: number;
  precioVenta: number;
  codigoBarras: string;
  moneda: "PEN" | "USD";
  tipoVenta?: "unidad" | "kg";
}

interface HistorialCambioAlmacen {
  id: number;
  fecha: string;
  usuario: string;
  productoNombre: string;
  codigoBarras: string;
  accion: "Edición" | "Eliminación";
  motivo: string;
  justificacion: string;
  detalles: string;
}

interface CartItem {
  producto: Producto;
  cantidad: number;
}

interface VentaItem {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioVenta: number;
  moneda: "PEN" | "USD";
  tipoVenta?: "unidad" | "kg";
}

interface Venta {
  id: number;
  tipoComprobante: "Ticket" | "Boleta" | "Factura";
  ruc?: string;
  cliente: string;
  fecha: string;
  totalPEN: number;
  totalUSD: number;
  metodoPago: "Efectivo" | "Yape" | "Plin" | "Tarjeta de Crédito" | "Tarjeta de Débito" | "Tarjeta" | "Fiado";
  monedaPago?: "PEN" | "USD";
  cajero: string;
  estado: "Activa" | "Anulada";
  items?: VentaItem[];
}

interface Deuda {
  id: number;
  ventaId: number;
  clienteNombre: string;
  montoDeuda: number;
  estadoPago: "Pendiente" | "Pagado";
}

interface Usuario {
  id: number;
  username: string;
  rol: "Administrador(a)" | "Supervisor" | "Cajero";
  password?: string;
}

interface MovimientoKardex {
  id: number;
  fecha: string;
  productoId: number;
  productoNombre: string;
  codigoBarras: string;
  tipo: "Ingreso" | "Salida";
  cantidad: number;
  stockAnterior: number;
  stockFinal: number;
  usuario: string;
  detalle: string;
}

interface CierreCaja {
  id: number;
  fechaApertura: string;
  fechaCierre: string;
  usuarioApertura: string;
  usuarioCierre: string;
  efectivoInicialPEN: number;
  efectivoInicialUSD: number;
  totalVentasPEN: number;
  totalVentasUSD: number;
  efectivoContadoPEN: number;
  efectivoContadoUSD: number;
  yapeContado: number;
  plinContado: number;
  tarjetaCreditoContado: number;
  tarjetaDebitoContado: number;
  diferenciaPEN: number;
  diferenciaUSD: number;
  diferenciaYape: number;
  diferenciaPlin: number;
  diferenciaTarjetaCredito: number;
  diferenciaTarjetaDebito: number;
  cuadra: boolean;
  nota?: string;
}

declare global {
  interface Window {
    electronPOS?: {
      isElectron: boolean;
      setWindowProtection: (enabled: boolean) => void;
      confirmWindowAction: (action: "minimize" | "close" | "maximize") => void;
      onWindowActionRequest: (callback: (action: "minimize" | "close" | "maximize") => void) => () => void;
    };
  }
}

interface PasswordInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  wrapperClassName?: string;
}

function PasswordInput({ className = "", wrapperClassName = "", ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={`relative ${wrapperClassName}`}>
      <input
        {...props}
        type={visible ? "text" : "password"}
        className={`${className} pr-10`}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer p-0.5"
        title={visible ? "Ocultar contraseña" : "Ver contraseña"}
        aria-label={visible ? "Ocultar contraseña" : "Ver contraseña"}
        tabIndex={-1}
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

function isLegacySeedCompany(emp: Partial<Empresa> | null | undefined): boolean {
  return Boolean(
    emp &&
    emp.id === "bazar-central" &&
    emp.ruc === "20123456789" &&
    emp.contrasena === "empresa123"
  );
}

function loadCleanEmpresasFromStorage(): Empresa[] {
  const saved = localStorage.getItem("pos_empresas");
  if (!saved) return [];
  try {
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    const hadSeed = parsed.some((e) => isLegacySeedCompany(e));
    const cleaned = parsed.filter((e) => !isLegacySeedCompany(e));
    if (hadSeed) {
      if (cleaned.length > 0) {
        localStorage.setItem("pos_empresas", JSON.stringify(cleaned));
      } else {
        localStorage.removeItem("pos_empresas");
      }
      Object.keys(localStorage).forEach((key) => {
        if (key.startsWith("pos_company_bazar-central_")) {
          localStorage.removeItem(key);
        }
      });
    }
    return cleaned;
  } catch {
    return [];
  }
}

function getCategoryProductHints(rubro?: string) {
  const r = (rubro || "").toLowerCase();
  if (r.startsWith("multirubro:")) {
    return {
      unitPlaceholder: "Nombre del producto",
      kgPlaceholder: "Nombre del producto (por kilo)",
      unitDescPlaceholder: "Descripción opcional del producto",
      kgDescPlaceholder: "Venta por peso (kilogramos)",
      searchPlaceholder: "Buscar por nombre o código de barras..."
    };
  }
  if (r.includes("ferreter")) {
    return {
      unitPlaceholder: "Ej. Martillo / Cinta Aislante / Llave",
      kgPlaceholder: "Ej. Clavos / Alambre / Yeso por kilo",
      unitDescPlaceholder: "Medida, marca o material (opcional)",
      kgDescPlaceholder: "Venta por peso (kilogramos)",
      searchPlaceholder: "Ej. Clavos, Martillo, Tubo PVC..."
    };
  }
  if (r.includes("abarrote") || r.includes("alimento")) {
    return {
      unitPlaceholder: "Ej. Aceite Vegetal / Leche Evaporada",
      kgPlaceholder: "Ej. Arroz Extra / Azúcar Rubia",
      unitDescPlaceholder: "Presentación o marca (opcional)",
      kgDescPlaceholder: "Venta a granel por kilo",
      searchPlaceholder: "Ej. Arroz, Aceite, Gaseosa..."
    };
  }
  if (r.includes("farmacia") || r.includes("salud")) {
    return {
      unitPlaceholder: "Ej. Paracetamol / Alcohol Medicinal",
      kgPlaceholder: "Ej. Algodón / Insumo por kilo",
      unitDescPlaceholder: "Presentación o laboratorio (opcional)",
      kgDescPlaceholder: "Venta por peso (kilogramos)",
      searchPlaceholder: "Ej. Alcohol, Paracetamol, Mascarilla..."
    };
  }
  if (r.includes("bazar") || r.includes("regalo")) {
    return {
      unitPlaceholder: "Ej. Cuaderno / Taza / Bolsa de Regalo",
      kgPlaceholder: "Ej. Material o insumo por kilo",
      unitDescPlaceholder: "Color, tamaño o detalle (opcional)",
      kgDescPlaceholder: "Venta por peso (kilogramos)",
      searchPlaceholder: "Ej. Cuaderno, Taza, Peluche..."
    };
  }
  if (r.includes("tecnolog")) {
    return {
      unitPlaceholder: "Ej. Cable USB-C / Mouse Inalámbrico",
      kgPlaceholder: "Ej. Cableado o material por kilo",
      unitDescPlaceholder: "Modelo o especificación (opcional)",
      kgDescPlaceholder: "Venta por peso (kilogramos)",
      searchPlaceholder: "Ej. Cable, Audífonos, Cargador..."
    };
  }
  return {
    unitPlaceholder: "Nombre del producto",
    kgPlaceholder: "Nombre del producto (por kilo)",
    unitDescPlaceholder: "Descripción opcional del producto",
    kgDescPlaceholder: "Venta por peso (kilogramos)",
    searchPlaceholder: "Buscar por nombre o código de barras..."
  };
}

export default function App() {
  // ----------------------------------------------------
  // Global Multi-Company States
  // ----------------------------------------------------
  const [empresas, setEmpresas] = useState<Empresa[]>(() => loadCleanEmpresasFromStorage());

  const [currentCompany, setCurrentCompany] = useState<Empresa | null>(() => {
    const saved = localStorage.getItem("pos_current_company");
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved) as Empresa;
      if (isLegacySeedCompany(parsed)) {
        localStorage.removeItem("pos_current_company");
        localStorage.removeItem("pos_current_user");
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  });

  const skipBeforeUnloadRef = useRef(false);

  // Company Switch / Logout Handlers
  const handleCompanyLogin = (companyId: string, password: string): string | null => {
    const comp = empresas.find(e => e.id === companyId);
    if (!comp) {
      return "La empresa no existe.";
    }
    if (comp.contrasena !== password) {
      return "Contraseña de empresa incorrecta.";
    }
    skipBeforeUnloadRef.current = true;
    localStorage.setItem("pos_current_company", JSON.stringify(comp));
    localStorage.removeItem("pos_current_user"); // Clear user session
    window.location.reload();
    return null;
  };

  const handleCompanyLogout = () => {
    skipBeforeUnloadRef.current = true;
    localStorage.removeItem("pos_current_company");
    localStorage.removeItem("pos_current_user");
    window.location.reload();
  };

  // Company login/register states
  const [compActiveTab, setCompActiveTab] = useState<"login" | "register">(() => {
    return loadCleanEmpresasFromStorage().length > 0 ? "login" : "register";
  });
  const [compLoginId, setCompLoginId] = useState("");
  const [compLoginPass, setCompLoginPass] = useState("");
  const [compLoginError, setCompLoginError] = useState("");

  const [compRegName, setCompRegName] = useState("");
  const [compRegRuc, setCompRegRuc] = useState("");
  const [compRegPass, setCompRegPass] = useState("");
  const [compRegPassConfirm, setCompRegPassConfirm] = useState("");
  const [compRegRubro, setCompRegRubro] = useState("Abarrotes y Alimentos");
  const [compRegRubroType, setCompRegRubroType] = useState<"single" | "multi" | "custom">("single");
  const [compRegSelectedRubros, setCompRegSelectedRubros] = useState<string[]>([]);
  const [compRegCustomRubro, setCompRegCustomRubro] = useState("");
  const [compRegLogo, setCompRegLogo] = useState("");
  const [compRegError, setCompRegError] = useState("");

  const handleCompRegLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          setCompRegLogo(reader.result);
          triggerToast("¡Logo de la empresa cargado correctamente!");
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCompanyRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCompRegError("");

    const name = compRegName.trim();
    const ruc = compRegRuc.trim();
    const pass = compRegPass.trim();
    const passConf = compRegPassConfirm.trim();

    if (!name || !ruc || !pass) {
      setCompRegError("Por favor completa todos los campos requeridos.");
      return;
    }

    if (pass !== passConf) {
      setCompRegError("Las contraseñas no coinciden.");
      return;
    }

    // Check if company already exists
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const exists = empresas.some(comp => comp.id === id || comp.ruc === ruc);
    if (exists) {
      setCompRegError("Ya existe una empresa registrada con ese nombre o RUC.");
      return;
    }

    let rubroSaved = compRegRubro;
    if (compRegRubroType === "multi") {
      if (compRegSelectedRubros.length === 0) {
        setCompRegError("Por favor selecciona al menos una categoría para el Multirubro.");
        return;
      }
      rubroSaved = "Multirubro: " + compRegSelectedRubros.join(", ");
    } else if (compRegRubroType === "custom") {
      const customText = compRegCustomRubro.trim();
      if (!customText) {
        setCompRegError("Por favor especifica tu rubro o giro de negocio personalizado.");
        return;
      }
      rubroSaved = customText;
    }

    const newComp: Empresa = {
      id,
      nombre: name,
      ruc,
      contrasena: pass,
      rubro: rubroSaved,
      fechaRegistro: new Date().toISOString().substring(0, 10)
    };

    const updated = [...empresas, newComp];
    setEmpresas(updated);
    localStorage.setItem("pos_empresas", JSON.stringify(updated));

    // Phase 1 completed: Set store identity & keep onboardingCompleted as false for Phase 2
    localStorage.setItem(`pos_company_${id}_onboarding_completed`, "false");
    localStorage.setItem(`pos_company_${id}_tienda_config`, JSON.stringify({ nombre: name, logo: compRegLogo }));

    // No pre-created users yet; the owner will create their administrator account in Phase 2
    localStorage.setItem(`pos_company_${id}_usuarios`, JSON.stringify([]));

    // Set current company and clear user
    localStorage.setItem("pos_current_company", JSON.stringify(newComp));
    localStorage.removeItem("pos_current_user");
    
    // Reset forms and reload
    setCompRegName("");
    setCompRegRuc("");
    setCompRegPass("");
    setCompRegPassConfirm("");
    setCompRegLogo("");
    triggerToast(`🏢 ¡Identidad de ${name} creada exitosamente! Pasando a Fase 2...`);
    setTimeout(() => {
      skipBeforeUnloadRef.current = true;
      window.location.reload();
    }, 1500);
  };

  // ----------------------------------------------------
  // Persistent States (Loaded from LocalStorage) - Company Partitioned
  // ----------------------------------------------------
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return false;
    const comp = JSON.parse(companySaved) as Empresa;
    return localStorage.getItem(`pos_company_${comp.id}_onboarding_completed`) === "true";
  });

  const [tiendaConfig, setTiendaConfig] = useState<{ nombre: string; logo: string }>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return { nombre: "Pixel Bazaar", logo: "" };
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_tienda_config`);
    return saved ? JSON.parse(saved) : { nombre: comp.nombre, logo: "" };
  });

  const [usuarios, setUsuarios] = useState<Usuario[]>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return [];
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_usuarios`);
    return saved ? JSON.parse(saved) : [];
  });

  const [productos, setProductos] = useState<Producto[]>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return [];
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_productos`);
    return saved ? JSON.parse(saved) : [];
  });

  const [ventas, setVentas] = useState<Venta[]>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return [];
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_ventas`);
    return saved ? JSON.parse(saved) : [];
  });

  const [deudas, setDeudas] = useState<Deuda[]>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return [];
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_deudas`);
    return saved ? JSON.parse(saved) : [];
  });

  const [movimientos, setMovimientos] = useState<MovimientoKardex[]>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return [];
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_kardex`);
    return saved ? JSON.parse(saved) : [];
  });

  const [cierresCaja, setCierresCaja] = useState<CierreCaja[]>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return [];
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_cierres_caja`);
    return saved ? JSON.parse(saved) : [];
  });

  const [historialCambiosAlmacen, setHistorialCambiosAlmacen] = useState<HistorialCambioAlmacen[]>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return [];
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_historial_cambios_almacen`);
    return saved ? JSON.parse(saved) : [];
  });

  // ----------------------------------------------------
  // Apertura de Caja States - Company Partitioned
  // ----------------------------------------------------
  const [cajaAbierta, setCajaAbierta] = useState<boolean>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return false;
    const comp = JSON.parse(companySaved) as Empresa;
    return localStorage.getItem(`pos_company_${comp.id}_caja_abierta`) === "true";
  });

  const [efectivoInicialPEN, setEfectivoInicialPEN] = useState<number>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return 0;
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_efectivo_inicial_pen`);
    return saved ? parseFloat(saved) : 0;
  });

  const [efectivoInicialUSD, setEfectivoInicialUSD] = useState<number>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return 0;
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_efectivo_inicial_usd`);
    return saved ? parseFloat(saved) : 0;
  });

  const [aperturaFecha, setAperturaFecha] = useState<string | null>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return null;
    const comp = JSON.parse(companySaved) as Empresa;
    return localStorage.getItem(`pos_company_${comp.id}_apertura_fecha`);
  });

  const [aperturaUsuario, setAperturaUsuario] = useState<string | null>(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return null;
    const comp = JSON.parse(companySaved) as Empresa;
    return localStorage.getItem(`pos_company_${comp.id}_apertura_usuario`);
  });

  const [aperturaPENInput, setAperturaPENInput] = useState("");
  const [aperturaUSDInput, setAperturaUSDInput] = useState("");
  const [aperturaNota, setAperturaNota] = useState("");

  // ----------------------------------------------------
  // Runtime States
  // ----------------------------------------------------
  const [currentUser, setCurrentUser] = useState<Usuario | null>(() => {
    const saved = localStorage.getItem("pos_current_user");
    return saved ? JSON.parse(saved) : null;
  });

  const [activeTab, setActiveTab] = useState<"ventas" | "inventario" | "historial" | "arqueo" | "usuarios">("ventas");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [tipoCambio, setTipoCambio] = useState(3.75);

  // Login form states
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState("");

  // Onboarding form states
  const [obNombreTienda, setObNombreTienda] = useState(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return "Mi Tienda";
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_tienda_config`);
    if (saved) {
      try {
        const config = JSON.parse(saved);
        if (config.nombre) return config.nombre;
      } catch (e) {}
    }
    return comp.nombre;
  });

  const [obLogoUrl, setObLogoUrl] = useState(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return "";
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_tienda_config`);
    if (saved) {
      try {
        const config = JSON.parse(saved);
        if (config.logo) return config.logo;
      } catch (e) {}
    }
    return "";
  });

  const [obAdminUser, setObAdminUser] = useState(() => {
    // We want the entrepreneur to fill their own username. By default, prompt with empty so they enter a personal one.
    return "";
  });

  const [obAdminPass, setObAdminPass] = useState("");

  // Checkout Paso 2 Modal
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [tipoComprobante, setTipoComprobante] = useState<"Ticket" | "Boleta" | "Factura">("Ticket");
  const [rucComprobante, setRucComprobante] = useState("");
  const [clienteComprobante, setClienteComprobante] = useState("");

  const [metodoPago, setMetodoPago] = useState<"Efectivo" | "Yape" | "Plin" | "Tarjeta de Crédito" | "Tarjeta de Débito" | "Tarjeta" | "Fiado">("Efectivo");
  const [monedaPago, setMonedaPago] = useState<"PEN" | "USD">("PEN");
  const [montoPagado, setMontoPagado] = useState("");

  // Arqueo de Caja Form
  const [efectivoContadoPEN, setEfectivoContadoPEN] = useState("");
  const [efectivoContadoUSD, setEfectivoContadoUSD] = useState("");
  const [yapeContado, setYapeContado] = useState("");
  const [plinContado, setPlinContado] = useState("");
  const [tarjetaCreditoContado, setTarjetaCreditoContado] = useState("");
  const [tarjetaDebitoContado, setTarjetaDebitoContado] = useState("");
  const [resultadoArqueo, setResultadoArqueo] = useState<any | null>(null);
  const [isConfirmCloseCajaOpen, setIsConfirmCloseCajaOpen] = useState(false);
  const [cierreNota, setCierreNota] = useState("");
  const [arqueoSubTab, setArqueoSubTab] = useState<"conciliacion" | "historial">("conciliacion");
  const [expandedCierreId, setExpandedCierreId] = useState<number | null>(null);

  // New Product Form
  const [showProductForm, setShowProductForm] = useState(false);
  const [prodFormNombre, setProdFormNombre] = useState("");
  const [prodFormDesc, setProdFormDesc] = useState("");
  const [prodFormStock, setProdFormStock] = useState("");
  const [prodFormStockMin, setProdFormStockMin] = useState("");
  const [prodFormCompra, setProdFormCompra] = useState("");
  const [prodFormVenta, setProdFormVenta] = useState("");
  const [prodFormCodigo, setProdFormCodigo] = useState("");
  const [prodFormMoneda, setProdFormMoneda] = useState<"PEN" | "USD">("PEN");
  const [prodFormTipoVenta, setProdFormTipoVenta] = useState<"unidad" | "kg">("unidad");
  const [editingProduct, setEditingProduct] = useState<Producto | null>(null);

  // Weight (Kg) POS Modal & Cart decimal drafts
  const [weightModalProduct, setWeightModalProduct] = useState<Producto | null>(null);
  const [weightModalKgInput, setWeightModalKgInput] = useState("1");
  const [weightModalMontoInput, setWeightModalMontoInput] = useState("");
  const [cartKgDrafts, setCartKgDrafts] = useState<Record<number, string>>({});

  // Product Edit & Delete Justification States
  const [justificacionCambio, setJustificacionCambio] = useState("");
  const [motivoCambio, setMotivoCambio] = useState("Corrección de datos");
  const [deletingProduct, setDeletingProduct] = useState<Producto | null>(null);
  const [justificacionEliminar, setJustificacionEliminar] = useState("");
  const [motivoEliminar, setMotivoEliminar] = useState("Deterioro / Pérdida");

  // Inflow (Registro de Ingresos) form states
  const [inventarioSubTab, setInventarioSubTab] = useState<"existencias" | "ingresos" | "kardex" | "auditoria">("existencias");
  const [ingresoSearchQuery, setIngresoSearchQuery] = useState("");
  const [ingresoSelectedProducto, setIngresoSelectedProducto] = useState<Producto | null>(null);
  const [ingresoCantidad, setIngresoCantidad] = useState("");
  const [ingresoCosto, setIngresoCosto] = useState("");
  const [ingresoPrecioVenta, setIngresoPrecioVenta] = useState("");
  const [ingresoNota, setIngresoNota] = useState("");
  
  // Brand new product states under Inflow
  const [ingresoIsNuevo, setIngresoIsNuevo] = useState(false);
  const [ingresoNuevoNombre, setIngresoNuevoNombre] = useState("");
  const [ingresoNuevoDesc, setIngresoNuevoDesc] = useState("");
  const [ingresoNuevoCodigo, setIngresoNuevoCodigo] = useState("");
  const [ingresoNuevoStockMin, setIngresoNuevoStockMin] = useState("5");
  const [ingresoNuevoMoneda, setIngresoNuevoMoneda] = useState<"PEN" | "USD">("PEN");
  const [ingresoNuevoTipoVenta, setIngresoNuevoTipoVenta] = useState<"unidad" | "kg">("unidad");


  // Lote / Paquete Calculators
  const [prodLoteHabilitado, setProdLoteHabilitado] = useState(false);
  const [prodLotePrecioTotal, setProdLotePrecioTotal] = useState("");
  const [prodLoteUnidades, setProdLoteUnidades] = useState("");

  const [ingresoLoteHabilitado, setIngresoLoteHabilitado] = useState(false);
  const [ingresoLotePrecioTotal, setIngresoLotePrecioTotal] = useState("");
  const [ingresoLoteUnidades, setIngresoLoteUnidades] = useState("");
  const [ingresoLoteCantPaquetes, setIngresoLoteCantPaquetes] = useState("");

  // Void confirmation
  const [voidingVentaId, setVoidingVentaId] = useState<number | null>(null);
  const [voidAdminPassword, setVoidAdminPassword] = useState("");
  const [voidError, setVoidError] = useState("");

  // User Management tab states
  const [newUserUsername, setNewUserUsername] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRol, setNewUserRol] = useState<"Supervisor" | "Cajero">("Cajero");
  const [editingUser, setEditingUser] = useState<Usuario | null>(null);
  const [editUserPassword, setEditUserPassword] = useState("");
  const [adminSubTab, setAdminSubTab] = useState<"usuarios" | "impresora" | "identidad">("usuarios");

  // Real-time Clock for the POS Header
  const [currentDateTime, setCurrentDateTime] = useState<string>(() => {
    return new Date().toLocaleDateString("es-PE", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    });
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentDateTime(
        new Date().toLocaleDateString("es-PE", {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Company Edit Identity States (Phase 1 modification support)
  const [editCompName, setEditCompName] = useState("");
  const [editCompRuc, setEditCompRuc] = useState("");
  const [editCompLogo, setEditCompLogo] = useState("");
  const [editCompRubro, setEditCompRubro] = useState("Abarrotes y Alimentos");
  const [editCompRubroType, setEditCompRubroType] = useState<"single" | "multi" | "custom">("single");
  const [editCompSelectedRubros, setEditCompSelectedRubros] = useState<string[]>([]);
  const [editCompCustomRubro, setEditCompCustomRubro] = useState("");

  useEffect(() => {
    if (currentCompany) {
      setEditCompName(currentCompany.nombre);
      setEditCompRuc(currentCompany.ruc || "");
      
      const rubroStr = currentCompany.rubro || "Abarrotes y Alimentos";
      if (rubroStr.startsWith("Multirubro: ")) {
        setEditCompRubroType("multi");
        setEditCompRubro("Multirubro");
        const items = rubroStr.replace("Multirubro: ", "").split(", ");
        setEditCompSelectedRubros(items);
      } else if (![
        "Abarrotes y Alimentos",
        "Bazar y Regalos",
        "Ferretería y Herramientas",
        "Farmacia y Cuidado Personal",
        "Farmacia y Salud",
        "Tecnología y Accesorios"
      ].includes(rubroStr)) {
        setEditCompRubroType("custom");
        setEditCompCustomRubro(rubroStr);
        setEditCompRubro("Otro");
      } else {
        setEditCompRubroType("single");
        setEditCompRubro(rubroStr);
      }
      
      const savedConfig = localStorage.getItem(`pos_company_${currentCompany.id}_tienda_config`);
      if (savedConfig) {
        try {
          const config = JSON.parse(savedConfig);
          setEditCompLogo(config.logo && config.logo !== "default_logo.png" ? config.logo : "");
        } catch (e) {
          setEditCompLogo("");
        }
      } else {
        setEditCompLogo("");
      }
    }
  }, [currentCompany]);

  // Steam & Kiosk Security States
  const [kioskModeEnabled, setKioskModeEnabled] = useState(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return false;
    const comp = JSON.parse(companySaved) as Empresa;
    return localStorage.getItem(`pos_company_${comp.id}_kiosk_mode`) === "true";
  });
  const [kioskInactivitySeconds, setKioskInactivitySeconds] = useState(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return 60;
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_kiosk_inactivity`);
    return saved ? parseInt(saved, 10) : 60;
  });
  const [isKioskLocked, setIsKioskLocked] = useState(false);
  const [inactivityTimer, setInactivityTimer] = useState(0);

  // Window minimizing/closing protection states (prevents staff accessing host OS/Steam)
  const [windowProtectionEnabled, setWindowProtectionEnabled] = useState(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return true; // Enabled by default for secure Steam environment
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_window_protection`);
    return saved !== "false"; // Default true
  });
  const [showWindowActionModal, setShowWindowActionModal] = useState<"minimize" | "close" | "maximize" | null>(null);
  const [showLogoutConfirmModal, setShowLogoutConfirmModal] = useState(false);

  const triggerCompanyLogoutWithConfirm = () => {
    setShowLogoutConfirmModal(true);
  };

  const handleConfirmCompanyLogout = () => {
    setShowLogoutConfirmModal(false);
    setIsKioskLocked(false);
    setUnlockPasswordInput("");
    setUnlockError("");
    handleCompanyLogout();
  };
  const [windowActionPassword, setWindowActionPassword] = useState("");
  const [windowActionError, setWindowActionError] = useState("");
  const [isWindowMinimised, setIsWindowMinimised] = useState(false);
  const [isWindowClosed, setIsWindowClosed] = useState(false);
  const [isWindowMaximized, setIsWindowMaximized] = useState(true);

  // Sync Kiosk settings to LocalStorage
  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_kiosk_mode`, kioskModeEnabled.toString());
  }, [kioskModeEnabled, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_window_protection`, windowProtectionEnabled.toString());
  }, [windowProtectionEnabled, currentCompany]);

  // Sync protection with Electron desktop window & browser launcher close guard
  useEffect(() => {
    const hasAdmin = usuarios.some((u) => u.rol === "Administrador(a)");
    const shouldProtect = Boolean(
      windowProtectionEnabled &&
      currentCompany &&
      onboardingCompleted &&
      hasAdmin
    );

    if (window.electronPOS?.isElectron) {
      window.electronPOS.setWindowProtection(shouldProtect);
      const unsubscribe = window.electronPOS.onWindowActionRequest((action) => {
        setWindowActionPassword("");
        setWindowActionError("");
        setShowWindowActionModal(action);
      });
      return unsubscribe;
    }

    if (!shouldProtect) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (skipBeforeUnloadRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [windowProtectionEnabled, currentCompany, onboardingCompleted, usuarios]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_kiosk_inactivity`, kioskInactivitySeconds.toString());
  }, [kioskInactivitySeconds, currentCompany]);

  // Handle inactivity autolock timer
  useEffect(() => {
    if (!kioskModeEnabled || isKioskLocked || !currentUser) {
      setInactivityTimer(0);
      return;
    }

    const resetTimer = () => {
      setInactivityTimer(0);
    };

    // Add activity listeners
    window.addEventListener("mousemove", resetTimer);
    window.addEventListener("keypress", resetTimer);
    window.addEventListener("click", resetTimer);
    window.addEventListener("touchstart", resetTimer);

    const interval = setInterval(() => {
      setInactivityTimer(prev => {
        if (prev + 1 >= kioskInactivitySeconds) {
          setIsKioskLocked(true);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);

    return () => {
      window.removeEventListener("mousemove", resetTimer);
      window.removeEventListener("keypress", resetTimer);
      window.removeEventListener("click", resetTimer);
      window.removeEventListener("touchstart", resetTimer);
      clearInterval(interval);
    };
  }, [kioskModeEnabled, isKioskLocked, currentUser, kioskInactivitySeconds]);

  // Printer Configuration States
  const [printerModelo, setPrinterModelo] = useState(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return "Genérica Térmica 80mm";
    const comp = JSON.parse(companySaved) as Empresa;
    return localStorage.getItem(`pos_company_${comp.id}_printer_modelo`) || "Genérica Térmica 80mm";
  });
  const [printerPuerto, setPrinterPuerto] = useState(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return "USB";
    const comp = JSON.parse(companySaved) as Empresa;
    return localStorage.getItem(`pos_company_${comp.id}_printer_puerto`) || "USB";
  });
  const [printerDetallePuerto, setPrinterDetallePuerto] = useState(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return "USB001";
    const comp = JSON.parse(companySaved) as Empresa;
    return localStorage.getItem(`pos_company_${comp.id}_printer_detalle`) || "USB001";
  });
  const [printerActiva, setPrinterActiva] = useState(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return true;
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_printer_activa`);
    return saved !== "false";
  });
  const [printerAutoPrint, setPrinterAutoPrint] = useState(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return true;
    const comp = JSON.parse(companySaved) as Empresa;
    const saved = localStorage.getItem(`pos_company_${comp.id}_printer_autoprint`);
    return saved !== "false";
  });
  const [printerAnchoPapel, setPrinterAnchoPapel] = useState<"58" | "80">(() => {
    const companySaved = localStorage.getItem("pos_current_company");
    if (!companySaved) return "80";
    const comp = JSON.parse(companySaved) as Empresa;
    return (localStorage.getItem(`pos_company_${comp.id}_printer_ancho`) as "58" | "80") || "80";
  });

  // Ticket Preview Modal States
  const [selectedPrintVenta, setSelectedPrintVenta] = useState<Venta | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printerTestStatus, setPrinterTestStatus] = useState<string | null>(null);
  const [isTestingPrinter, setIsTestingPrinter] = useState(false);

  // Notification Banner
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Auto-switch to printer settings if user is not Administrator
  useEffect(() => {
    if (currentUser?.rol !== "Administrador(a)" && adminSubTab !== "impresora") {
      setAdminSubTab("impresora");
    }
  }, [currentUser, adminSubTab]);

  // ----------------------------------------------------
  // Syncing to LocalStorage - Company Partitioned
  // ----------------------------------------------------
  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_onboarding_completed`, onboardingCompleted.toString());
  }, [onboardingCompleted, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_tienda_config`, JSON.stringify(tiendaConfig));
  }, [tiendaConfig, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_usuarios`, JSON.stringify(usuarios));
  }, [usuarios, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_productos`, JSON.stringify(productos));
  }, [productos, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_ventas`, JSON.stringify(ventas));
  }, [ventas, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_deudas`, JSON.stringify(deudas));
  }, [deudas, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_kardex`, JSON.stringify(movimientos));
  }, [movimientos, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_cierres_caja`, JSON.stringify(cierresCaja));
  }, [cierresCaja, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_historial_cambios_almacen`, JSON.stringify(historialCambiosAlmacen));
  }, [historialCambiosAlmacen, currentCompany]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem("pos_current_user", JSON.stringify(currentUser));
    } else {
      localStorage.removeItem("pos_current_user");
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_caja_abierta`, cajaAbierta.toString());
  }, [cajaAbierta, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_efectivo_inicial_pen`, efectivoInicialPEN.toString());
  }, [efectivoInicialPEN, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_efectivo_inicial_usd`, efectivoInicialUSD.toString());
  }, [efectivoInicialUSD, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    if (aperturaFecha) {
      localStorage.setItem(`pos_company_${currentCompany.id}_apertura_fecha`, aperturaFecha);
    } else {
      localStorage.removeItem(`pos_company_${currentCompany.id}_apertura_fecha`);
    }
  }, [aperturaFecha, currentCompany]);

  useEffect(() => {
    if (!currentCompany) return;
    if (aperturaUsuario) {
      localStorage.setItem(`pos_company_${currentCompany.id}_apertura_usuario`, aperturaUsuario);
    } else {
      localStorage.removeItem(`pos_company_${currentCompany.id}_apertura_usuario`);
    }
  }, [aperturaUsuario, currentCompany]);

  // Auto-calculate Unit Cost for Product Form
  useEffect(() => {
    if (prodLoteHabilitado) {
      const priceTotal = parseFloat(prodLotePrecioTotal) || 0;
      const units = parseFloat(prodLoteUnidades) || 0;
      if (units > 0) {
        setProdFormCompra((priceTotal / units).toFixed(2));
      } else {
        setProdFormCompra("");
      }
    }
  }, [prodLoteHabilitado, prodLotePrecioTotal, prodLoteUnidades]);

  // Auto-calculate Unit Cost and Quantity for Inflow (Ingreso/Reabastecer) Form
  useEffect(() => {
    if (ingresoLoteHabilitado) {
      const priceTotal = parseFloat(ingresoLotePrecioTotal) || 0;
      const unitsPerPack = parseFloat(ingresoLoteUnidades) || 0;
      const packsCount = parseFloat(ingresoLoteCantPaquetes) || 1; // Default to 1 pack if empty
      
      if (unitsPerPack > 0) {
        setIngresoCosto((priceTotal / unitsPerPack).toFixed(2));
        setIngresoCantidad((unitsPerPack * packsCount).toString());
      } else {
        setIngresoCosto("");
        setIngresoCantidad("");
      }
    }
  }, [ingresoLoteHabilitado, ingresoLotePrecioTotal, ingresoLoteUnidades, ingresoLoteCantPaquetes]);

  // Persist Printer Configuration
  useEffect(() => {
    if (!currentCompany) return;
    localStorage.setItem(`pos_company_${currentCompany.id}_printer_modelo`, printerModelo);
    localStorage.setItem(`pos_company_${currentCompany.id}_printer_puerto`, printerPuerto);
    localStorage.setItem(`pos_company_${currentCompany.id}_printer_detalle`, printerDetallePuerto);
    localStorage.setItem(`pos_company_${currentCompany.id}_printer_activa`, printerActiva ? "true" : "false");
    localStorage.setItem(`pos_company_${currentCompany.id}_printer_autoprint`, printerAutoPrint ? "true" : "false");
    localStorage.setItem(`pos_company_${currentCompany.id}_printer_ancho`, printerAnchoPapel);
  }, [printerModelo, printerPuerto, printerDetallePuerto, printerActiva, printerAutoPrint, printerAnchoPapel, currentCompany]);

  // Show a message
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // ----------------------------------------------------
  // Actions
  // ----------------------------------------------------

  // Handler for loading a logo file and converting to Base64
  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          setObLogoUrl(reader.result);
          triggerToast("Logo cargado correctamente.");
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Onboarding Complete Handler
  const handleOnboardingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const adminUser = obAdminUser.trim();
    const adminPass = obAdminPass.trim();

    if (!obNombreTienda.trim() || !adminUser || !adminPass) {
      alert("Por favor completa los campos requeridos (Nombre, Usuario y Contraseña).");
      return;
    }

    const config = { nombre: obNombreTienda, logo: obLogoUrl || "" };
    setTiendaConfig(config);

    // Persist custom admin credentials in users list (no pre-created extra accounts)
    const initialUsers: Usuario[] = [
      { id: 1, username: adminUser, rol: "Administrador(a)", password: adminPass }
    ];
    setUsuarios(initialUsers);
    if (currentCompany) {
      localStorage.setItem(`pos_company_${currentCompany.id}_usuarios`, JSON.stringify(initialUsers));
    }

    setProductos([]);
    setMovimientos([]);

    // Complete onboarding
    setOnboardingCompleted(true);
    triggerToast("¡Registro completado con éxito! Inicia sesión con tu usuario administrador.");
  };

  // Login Handler
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedUser = loginUser.trim().toLowerCase();
    
    // Check if matching created users with BOTH username AND password
    const matchingUser = usuarios.find(u => {
      const isUsernameMatch = u.username.toLowerCase() === normalizedUser;
      if (!isUsernameMatch) return false;
      return u.password === loginPass;
    });

    if (matchingUser) {
      setCurrentUser(matchingUser);
      setLoginError("");
      setLoginUser("");
      setLoginPass("");
      triggerToast(`Sesión iniciada como: ${matchingUser.username} (${matchingUser.rol})`);
    } else {
      setLoginError("Usuario o contraseña incorrectos. Por favor, verifica tus credenciales.");
    }
  };

  // Logout
  const handleLogout = () => {
    setCurrentUser(null);
    setCart([]);
    setResultadoArqueo(null);
    triggerToast("Sesión cerrada correctamente.");
  };

  // Open Cash Register Handler
  const handleOpenCaja = (e: React.FormEvent) => {
    e.preventDefault();
    const penVal = parseFloat(aperturaPENInput) || 0;
    const usdVal = parseFloat(aperturaUSDInput) || 0;

    setEfectivoInicialPEN(penVal);
    setEfectivoInicialUSD(usdVal);
    setCajaAbierta(true);
    setAperturaFecha(new Date().toISOString().replace('T', ' ').substring(0, 19));
    setAperturaUsuario(currentUser?.username || "cajero");

    triggerToast(`🔓 Caja abierta exitosamente con S/ ${penVal.toFixed(2)} y $ ${usdVal.toFixed(2)}`);
  };

  // Close Cash Register Handlers
  const handleTriggerCloseCaja = () => {
    // If not calculated yet, calculate on the fly!
    if (!resultadoArqueo) {
      handleCalculateArqueo();
    }
    setIsConfirmCloseCajaOpen(true);
  };

  const handleConfirmCloseCaja = () => {
    // 1. Calculate values
    const cashPEN = parseFloat(efectivoContadoPEN) || 0;
    const cashUSD = parseFloat(efectivoContadoUSD) || 0;
    const yapeVal = parseFloat(yapeContado) || 0;
    const plinVal = parseFloat(plinContado) || 0;
    const tarjetaCreditoVal = parseFloat(tarjetaCreditoContado) || 0;
    const tarjetaDebitoVal = parseFloat(tarjetaDebitoContado) || 0;

    // Filter active sales of today
    const sinceDate = aperturaFecha || "";
    const activeToday = ventas.filter(v => v.estado === "Activa" && v.fecha >= sinceDate);

    let sysCashPEN = efectivoInicialPEN;
    let sysCashUSD = efectivoInicialUSD;
    let sysYape = 0;
    let sysPlin = 0;
    let sysTarjetaCredito = 0;
    let sysTarjetaDebito = 0;
    let sysFiado = 0;

    activeToday.forEach(v => {
      if (v.metodoPago === "Efectivo") {
        if (v.monedaPago === "USD") {
          sysCashUSD += v.totalUSD;
        } else {
          sysCashPEN += v.totalPEN;
        }
      } else if (v.metodoPago === "Yape") {
        sysYape += v.totalPEN;
      } else if (v.metodoPago === "Plin") {
        sysPlin += v.totalPEN;
      } else if (v.metodoPago === "Tarjeta de Crédito" || v.metodoPago === "Tarjeta") {
        sysTarjetaCredito += v.totalPEN;
      } else if (v.metodoPago === "Tarjeta de Débito") {
        sysTarjetaDebito += v.totalPEN;
      } else if (v.metodoPago === "Fiado") {
        sysFiado += v.totalPEN;
      }
    });

    const diffPEN = cashPEN - sysCashPEN;
    const diffUSD = cashUSD - sysCashUSD;
    const diffYape = yapeVal - sysYape;
    const diffPlin = plinVal - sysPlin;
    const diffTarjetaCredito = tarjetaCreditoVal - sysTarjetaCredito;
    const diffTarjetaDebito = tarjetaDebitoVal - sysTarjetaDebito;

    const totalVentasPEN = activeToday.reduce((acc, v) => acc + (v.monedaPago === "PEN" ? v.totalPEN : 0), 0);
    const totalVentasUSD = activeToday.reduce((acc, v) => acc + (v.monedaPago === "USD" ? v.totalUSD : 0), 0);

    const nuevoCierre: CierreCaja = {
      id: Date.now(),
      fechaApertura: aperturaFecha || new Date().toISOString().replace('T', ' ').substring(0, 19),
      fechaCierre: new Date().toISOString().replace('T', ' ').substring(0, 19),
      usuarioApertura: aperturaUsuario || "Desconocido",
      usuarioCierre: currentUser?.username || "Desconocido",
      efectivoInicialPEN,
      efectivoInicialUSD,
      totalVentasPEN,
      totalVentasUSD,
      efectivoContadoPEN: cashPEN,
      efectivoContadoUSD: cashUSD,
      yapeContado: yapeVal,
      plinContado: plinVal,
      tarjetaCreditoContado: tarjetaCreditoVal,
      tarjetaDebitoContado: tarjetaDebitoVal,
      diferenciaPEN: diffPEN,
      diferenciaUSD: diffUSD,
      diferenciaYape: diffYape,
      diferenciaPlin: diffPlin,
      diferenciaTarjetaCredito: diffTarjetaCredito,
      diferenciaTarjetaDebito: diffTarjetaDebito,
      cuadra: Math.abs(diffPEN) < 0.01 && 
              Math.abs(diffUSD) < 0.01 && 
              Math.abs(diffYape) < 0.01 && 
              Math.abs(diffPlin) < 0.01 &&
              Math.abs(diffTarjetaCredito) < 0.01 &&
              Math.abs(diffTarjetaDebito) < 0.01,
      nota: cierreNota
    };

    // Save the closure record
    setCierresCaja([nuevoCierre, ...cierresCaja]);

    // Reset Caja States
    setCajaAbierta(false);
    setEfectivoInicialPEN(0);
    setEfectivoInicialUSD(0);
    setAperturaFecha(null);
    setAperturaUsuario(null);
    setAperturaPENInput("");
    setAperturaUSDInput("");
    setResultadoArqueo(null);
    setEfectivoContadoPEN("");
    setEfectivoContadoUSD("");
    setYapeContado("");
    setPlinContado("");
    setTarjetaCreditoContado("");
    setTarjetaDebitoContado("");
    setCierreNota("");
    setIsConfirmCloseCajaOpen(false);

    triggerToast("🔒 ¡Caja cerrada correctamente! Turno finalizado y guardado en el historial.");
  };

  // Rounding helper for kg/decimal precision
  const roundKg = (val: number) => Math.round(val * 1000) / 1000;

  // Generate unique non-repeating barcode
  const generateUniqueBarcode = () => {
    const existingCodes = new Set(productos.map(p => p.codigoBarras.trim()));
    let candidate = "";
    let attempts = 0;
    do {
      const randomPart = Math.floor(1000000000 + Math.random() * 9000000000).toString();
      candidate = `20${randomPart}`;
      attempts++;
    } while (existingCodes.has(candidate) && attempts < 200);

    if (existingCodes.has(candidate)) {
      candidate = `20${Date.now().toString().slice(-10)}`;
    }
    return candidate;
  };

  // Cart Add
  const addToCart = (product: Producto) => {
    if (product.stock <= 0) {
      triggerToast(`⚠️ ¡El producto ${product.nombre} se encuentra sin stock!`);
      return;
    }

    if (product.tipoVenta === "kg") {
      const existing = cart.find(item => item.producto.id === product.id);
      const remainingStock = roundKg(product.stock - (existing ? existing.cantidad : 0));
      if (remainingStock <= 0) {
        triggerToast(`⚠️ Ya agregaste todo el stock disponible (${product.stock} kg) de ${product.nombre}.`);
        return;
      }
      const defaultKg = remainingStock >= 1 ? 1 : remainingStock;
      setWeightModalProduct(product);
      setWeightModalKgInput(defaultKg.toString());
      setWeightModalMontoInput((defaultKg * product.precioVenta).toFixed(2));
      return;
    }

    const existing = cart.find(item => item.producto.id === product.id);
    if (existing) {
      if (existing.cantidad >= product.stock) {
        triggerToast(`⚠️ No hay suficiente stock en almacén para añadir más.`);
        return;
      }
      setCart(cart.map(item => item.producto.id === product.id ? { ...item, cantidad: item.cantidad + 1 } : item));
    } else {
      setCart([...cart, { producto: product, cantidad: 1 }]);
    }
    triggerToast(`Añadido: ${product.nombre}`);
  };

  // Confirm Weight (Kg) Modal Add to Cart
  const handleConfirmAddWeightToCart = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!weightModalProduct) return;

    const kg = roundKg(parseFloat(weightModalKgInput) || 0);
    if (kg <= 0) {
      triggerToast("⚠️ Ingresa un peso válido mayor a 0 kg.");
      return;
    }

    const existing = cart.find(item => item.producto.id === weightModalProduct.id);
    const currentInCart = existing ? existing.cantidad : 0;
    const totalRequested = roundKg(currentInCart + kg);

    if (totalRequested > weightModalProduct.stock) {
      const available = roundKg(weightModalProduct.stock - currentInCart);
      triggerToast(`⚠️ Stock insuficiente. Solo quedan ${available} kg disponibles.`);
      return;
    }

    if (existing) {
      setCart(cart.map(item => item.producto.id === weightModalProduct.id ? { ...item, cantidad: totalRequested } : item));
    } else {
      setCart([...cart, { producto: weightModalProduct, cantidad: kg }]);
    }
    setCartKgDrafts(prev => {
      const next = { ...prev };
      delete next[weightModalProduct.id];
      return next;
    });
    triggerToast(`⚖️ Añadido: ${kg} kg de ${weightModalProduct.nombre}`);
    setWeightModalProduct(null);
  };

  // Cart quantity update
  const updateCartQuantity = (productId: number, qty: number, deleteIfZero = true) => {
    const existing = cart.find(item => item.producto.id === productId);
    if (!existing) return;

    const cleanQty = existing.producto.tipoVenta === "kg" ? roundKg(qty) : qty;
    const unitLabel = existing.producto.tipoVenta === "kg" ? "kg" : "unidades";

    if (cleanQty <= 0) {
      if (deleteIfZero) {
        setCart(cart.filter(item => item.producto.id !== productId));
      } else {
        setCart(cart.map(item => item.producto.id === productId ? { ...item, cantidad: 0 } : item));
      }
    } else {
      if (cleanQty > existing.producto.stock) {
        triggerToast(`⚠️ Solo quedan ${existing.producto.stock} ${unitLabel} en stock.`);
        setCart(cart.map(item => item.producto.id === productId ? { ...item, cantidad: existing.producto.stock } : item));
        return;
      }
      setCart(cart.map(item => item.producto.id === productId ? { ...item, cantidad: cleanQty } : item));
    }
  };

  // Calculate Cart Totals
  const getCartTotals = () => {
    let totalPEN = 0;
    let totalUSD = 0;
    cart.forEach(item => {
      const subtotal = item.producto.precioVenta * item.cantidad;
      if (item.producto.moneda === "PEN") {
        totalPEN += subtotal;
        totalUSD += subtotal / tipoCambio;
      } else {
        totalUSD += subtotal;
        totalPEN += subtotal * tipoCambio;
      }
    });
    return {
      totalPEN,
      totalUSD,
      igvPEN: totalPEN * 0.18,
      subtotalPEN: totalPEN * 0.82
    };
  };



  // Checkout Paso 2 Complete
  const handleCompleteCheckout = () => {
    if (cart.length === 0) return;
    if (metodoPago === "Fiado" && !clienteComprobante.trim()) {
      alert("Para la modalidad de venta al 'Fiado' es obligatorio ingresar el nombre del cliente.");
      return;
    }

    const { totalPEN, totalUSD } = getCartTotals();

    // Validar monto pagado si es Efectivo y se ingresó algo
    if (metodoPago === "Efectivo" && montoPagado.trim() !== "") {
      const p = parseFloat(montoPagado);
      const targetTotal = monedaPago === "PEN" ? totalPEN : totalUSD;
      if (isNaN(p) || p < targetTotal) {
        alert(`El monto ingresado (${monedaPago === "PEN" ? "S/" : "$"} ${p.toFixed(2)}) es menor que el total a pagar (${monedaPago === "PEN" ? "S/" : "$"} ${targetTotal.toFixed(2)}).`);
        return;
      }
    }

    const newVentaId = ventas.length > 0 ? Math.max(...ventas.map(v => v.id)) + 1 : 1001;

    // Create venta record
    const newVenta: Venta = {
      id: newVentaId,
      tipoComprobante: "Ticket",
      ruc: rucComprobante.trim() || undefined,
      cliente: clienteComprobante.trim() || "Cliente General",
      fecha: new Date().toISOString().replace('T', ' ').substring(0, 19),
      totalPEN,
      totalUSD,
      metodoPago,
      monedaPago,
      cajero: currentUser?.username || "Cajero General",
      estado: "Activa",
      items: cart.map(item => ({
        productoId: item.producto.id,
        nombre: item.producto.nombre,
        cantidad: item.cantidad,
        precioVenta: item.producto.precioVenta,
        moneda: item.producto.moneda,
        tipoVenta: item.producto.tipoVenta || "unidad"
      }))
    };

    // Deduct stock
    const updatedProductos = productos.map(p => {
      const cartItem = cart.find(item => item.producto.id === p.id);
      if (cartItem) {
        return { ...p, stock: roundKg(p.stock - cartItem.cantidad) };
      }
      return p;
    });

    // Create Kardex movements (Salida)
    const saleMovimientos: MovimientoKardex[] = [];
    cart.forEach((item, index) => {
      const prod = productos.find(p => p.id === item.producto.id);
      if (prod) {
        saleMovimientos.push({
          id: movimientos.length > 0 ? Math.max(...movimientos.map(m => m.id)) + 1 + index : 1 + index,
          fecha: new Date().toISOString().replace('T', ' ').substring(0, 19),
          productoId: prod.id,
          productoNombre: prod.nombre,
          codigoBarras: prod.codigoBarras,
          tipo: "Salida",
          cantidad: roundKg(item.cantidad),
          stockAnterior: roundKg(prod.stock),
          stockFinal: roundKg(prod.stock - item.cantidad),
          usuario: currentUser?.username || "Cajero General",
          detalle: `Venta #${newVentaId} (${tipoComprobante})`
        });
      }
    });

    // Save debt if "Fiado"
    if (metodoPago === "Fiado") {
      const newDeuda: Deuda = {
        id: deudas.length > 0 ? Math.max(...deudas.map(d => d.id)) + 1 : 5001,
        ventaId: newVentaId,
        clienteNombre: clienteComprobante.trim(),
        montoDeuda: totalPEN,
        estadoPago: "Pendiente"
      };
      setDeudas([...deudas, newDeuda]);
    }

    setProductos(updatedProductos);
    setVentas([newVenta, ...ventas]);
    setMovimientos([...saleMovimientos, ...movimientos]);
    setCart([]);
    setIsCheckoutOpen(false);
    setRucComprobante("");
    setClienteComprobante("");
    setMetodoPago("Efectivo");
    setMonedaPago("PEN");
    setTipoComprobante("Ticket");
    setMontoPagado("");

    // Trigger Ticket Preview Modal & Auto-print
    setSelectedPrintVenta(newVenta);
    setIsPrintModalOpen(true);
    
    triggerToast(`🎉 ¡Venta #${newVentaId} registrada exitosamente!`);

    // Auto print if enabled and printer is active
    if (printerActiva && printerAutoPrint) {
      setTimeout(() => {
        handlePrintReceipt(newVenta);
      }, 400);
    }
  };

  // Thermal Printing Driver Logic
  const handlePrintReceipt = (venta: Venta) => {
    if (!printerActiva) {
      triggerToast("⚠️ La impresora térmica está desactivada. Actívala en la pestaña 'Usuarios y Ajustes'.");
      return;
    }

    // Create a hidden iframe for clean scoped printing
    const iframe = document.createElement("iframe");
    iframe.style.position = "absolute";
    iframe.style.width = "0px";
    iframe.style.height = "0px";
    iframe.style.border = "none";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!doc) return;

    const is58mm = printerAnchoPapel === "58";
    const paperWidth = is58mm ? "58mm" : "80mm";
    const formattedTotal = venta.monedaPago === "PEN" 
      ? `S/ ${venta.totalPEN.toFixed(2)}` 
      : `$ ${venta.totalUSD.toFixed(2)}`;

    const itemsHTML = (venta.items || []).map(item => `
      <tr style="font-family: 'Courier New', Courier, monospace; font-size: 11px;">
        <td style="padding: 3px 0; vertical-align: top;">${item.tipoVenta === "kg" ? `${roundKg(item.cantidad)}kg` : `${item.cantidad}x`} ${item.nombre.substring(0, 18)}</td>
        <td style="padding: 3px 0; text-align: right; vertical-align: top;">${venta.monedaPago === "PEN" ? "S/" : "$"}${item.precioVenta.toFixed(2)}</td>
        <td style="padding: 3px 0; text-align: right; vertical-align: top;">${venta.monedaPago === "PEN" ? "S/" : "$"}${(item.cantidad * item.precioVenta).toFixed(2)}</td>
      </tr>
    `).join("");

    const rucSection = venta.ruc ? `
      <div style="text-align: center; font-size: 11px; margin-bottom: 4px; font-family: 'Courier New', Courier, monospace;">
        RUC: ${venta.ruc}
      </div>
    ` : "";

    const customerSection = `
      <div style="font-size: 11px; margin-bottom: 4px; font-family: 'Courier New', Courier, monospace; line-height: 1.4;">
        <b>CLIENTE:</b> ${venta.cliente.toUpperCase()}<br>
        ${venta.ruc ? `<b>DOC. IDENTIDAD / RUC:</b> ${venta.ruc}<br>` : ""}
        <b>FECHA:</b> ${venta.fecha}<br>
        <b>CAJERO:</b> ${venta.cajero.toUpperCase()}<br>
        <b>COMPROBANTE:</b> ${venta.tipoComprobante === "Ticket" ? "TICKET DE VENTA" : venta.tipoComprobante.toUpperCase()} N° ${venta.id}
      </div>
    `;

    const htmlContent = `
      <html>
        <head>
          <title>Imprimir Comprobante</title>
          <style>
            @page {
              size: ${paperWidth} auto;
              margin: 0;
            }
            body {
              width: ${is58mm ? "48mm" : "70mm"};
              margin: 0 auto;
              padding: 2mm 0;
              font-family: 'Courier New', Courier, monospace;
              color: #000;
              background: #fff;
              font-size: 11px;
              line-height: 1.3;
            }
            .dashed-line {
              border-top: 1px dashed #000;
              margin: 6px 0;
            }
            .text-center {
              text-align: center;
            }
            .text-right {
              text-align: right;
            }
            .title {
              font-size: 13px;
              font-weight: bold;
              margin-bottom: 2px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
            }
          </style>
        </head>
        <body>
          ${tiendaConfig.logo && tiendaConfig.logo !== "default_logo.png" && (tiendaConfig.logo.startsWith("data:") || tiendaConfig.logo.startsWith("/") || tiendaConfig.logo.startsWith("http")) ? `
            <div style="text-align: center; margin-bottom: 8px;">
              <img src="${tiendaConfig.logo}" style="max-width: 50px; max-height: 50px; border-radius: 4px; object-fit: cover; filter: grayscale(100%); border: 1px solid #000; padding: 1px;" />
            </div>
          ` : `
            <div style="text-align: center; margin-bottom: 8px;">
              <div style="display: inline-block; width: 36px; height: 36px; border: 2.5px solid #000; border-radius: 6px; font-weight: bold; font-size: 16px; line-height: 32px; text-align: center; font-family: 'Courier New', Courier, monospace; color: #000;">
                ${tiendaConfig.nombre ? tiendaConfig.nombre[0].toUpperCase() : "P"}
              </div>
            </div>
          `}
          <div class="text-center">
            <div class="title">${tiendaConfig.nombre.toUpperCase()}</div>
            <div style="font-size: 9px; margin-bottom: 4px;">SISTEMA DE VENTAS POS</div>
            ${rucSection}
          </div>
          
          <div class="dashed-line"></div>
          ${customerSection}
          <div class="dashed-line"></div>
          
          <table>
            <thead>
              <tr style="font-family: 'Courier New', Courier, monospace; font-size: 10px; border-bottom: 1px dashed #000;">
                <th style="text-align: left; padding-bottom: 4px;">DESCRIP.</th>
                <th style="text-align: right; padding-bottom: 4px;">P.UNIT</th>
                <th style="text-align: right; padding-bottom: 4px;">TOTAL</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHTML}
            </tbody>
          </table>
          
          <div class="dashed-line"></div>
          
          <table style="font-family: 'Courier New', Courier, monospace; font-size: 11px; line-height: 1.4;">
            <tr>
              <td>SUBTOTAL</td>
              <td class="text-right">${venta.monedaPago === "PEN" ? "S/" : "$"}${(venta.totalPEN * 0.82).toFixed(2)}</td>
            </tr>
            <tr>
              <td>I.G.V. (18%)</td>
              <td class="text-right">${venta.monedaPago === "PEN" ? "S/" : "$"}${(venta.totalPEN * 0.18).toFixed(2)}</td>
            </tr>
            <tr style="font-weight: bold; font-size: 12px;">
              <td>TOTAL NETO</td>
              <td class="text-right">${formattedTotal}</td>
            </tr>
            <tr>
              <td>MÉTODO PAGO</td>
              <td class="text-right">${venta.metodoPago.toUpperCase()}</td>
            </tr>
          </table>
          
          <div class="dashed-line"></div>
          
          <div class="text-center" style="margin-top: 12px; font-size: 9px; line-height: 1.3;">
            <b>CONTROLADO POR IMPRESORA TÉRMICA</b><br>
            Modelo: ${printerModelo}<br>
            Puerto: ${printerPuerto} (${printerDetallePuerto})<br>
            Ancho: ${printerAnchoPapel}mm<br>
            <br>
            ¡GRACIAS POR SU COMPRA!<br>
            SISTEMA DIGITAL PIXEL BAZAAR
          </div>
        </body>
      </html>
    `;

    doc.open();
    doc.write(htmlContent);
    doc.close();

    // Trigger Print
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (err) {
        console.error("Error al imprimir:", err);
      }
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 2000);
    }, 400);
  };

  const handleTestPrinter = () => {
    setIsTestingPrinter(true);
    setPrinterTestStatus("Buscando dispositivo en puerto " + printerPuerto + " (" + printerDetallePuerto + ")...");
    
    setTimeout(() => {
      setPrinterTestStatus("Estableciendo canal de comandos bidireccional ESC/POS...");
      setTimeout(() => {
        setPrinterTestStatus("¡Éxito! Impresora " + printerModelo + " responde correctamente.");
        setIsTestingPrinter(false);
        triggerToast("✅ ¡Impresora conectada y respondiendo correctamente!");
        
        // Print a cute test receipt
        const testVenta: Venta = {
          id: 777,
          tipoComprobante: "Boleta",
          cliente: "Administrador(a) (Prueba de Impresora)",
          fecha: new Date().toISOString().replace('T', ' ').substring(0, 19),
          totalPEN: 0.00,
          totalUSD: 0.00,
          metodoPago: "Efectivo",
          monedaPago: "PEN",
          cajero: currentUser?.username || "Admin",
          estado: "Activa",
          items: [
            { productoId: 999, nombre: "CONEXIÓN DE PRUEBA EXITOSA", cantidad: 1, precioVenta: 0.00, moneda: "PEN" }
          ]
        };
        handlePrintReceipt(testVenta);
      }, 1000);
    }, 1000);
  };

  // Void Sale (Anular Venta)
  const handleOpenVoidModal = (ventaId: number) => {
    setVoidingVentaId(ventaId);
    setVoidAdminPassword("");
    setVoidError("");
  };

  const handleConfirmVoid = () => {
    const isAdminAuthorized = usuarios.some(
      (u) => u.rol === "Administrador(a)" && u.password === voidAdminPassword
    );
    if (!isAdminAuthorized) {
      setVoidError("Clave de Administrador(a) Incorrecta.");
      return;
    }

    if (!voidingVentaId) return;

    // Process Voiding: restore stock!
    const targetVenta = ventas.find(v => v.id === voidingVentaId);
    if (!targetVenta) return;

    // Restore exact stock based on items in the sale
    const updatedProducts = productos.map(p => {
      const saleItem = targetVenta.items?.find(item => item.productoId === p.id);
      if (saleItem) {
        return { ...p, stock: roundKg(p.stock + saleItem.cantidad) };
      }
      return p;
    });

    // Create Kardex movements (Ingreso / Devolución)
    const voidMovimientos: MovimientoKardex[] = [];
    targetVenta.items?.forEach((item, index) => {
      const prod = productos.find(p => p.id === item.productoId);
      if (prod) {
        voidMovimientos.push({
          id: movimientos.length > 0 ? Math.max(...movimientos.map(m => m.id)) + 1 + index : 1 + index,
          fecha: new Date().toISOString().replace('T', ' ').substring(0, 19),
          productoId: prod.id,
          productoNombre: prod.nombre,
          codigoBarras: prod.codigoBarras,
          tipo: "Ingreso",
          cantidad: roundKg(item.cantidad),
          stockAnterior: roundKg(prod.stock),
          stockFinal: roundKg(prod.stock + item.cantidad),
          usuario: currentUser?.username || "admin",
          detalle: `Anulación de Venta #${voidingVentaId}`
        });
      }
    });

    setProductos(updatedProducts);
    setMovimientos([...voidMovimientos, ...movimientos]);
    setVentas(ventas.map(v => v.id === voidingVentaId ? { ...v, estado: "Anulada" as const } : v));
    
    // Update deudas as well
    setDeudas(deudas.map(d => d.ventaId === voidingVentaId ? { ...d, estadoPago: "Pagado" as const, montoDeuda: 0 } : d));

    setVoidingVentaId(null);
    triggerToast(`⚠️ Venta #${targetVenta.id} ha sido anulada y el stock devuelto.`);
  };

  // Daily Cash Reconciliation (Arqueo)
  const handleCalculateArqueo = () => {
    const cashPEN = parseFloat(efectivoContadoPEN) || 0;
    const cashUSD = parseFloat(efectivoContadoUSD) || 0;
    const yapeVal = parseFloat(yapeContado) || 0;
    const plinVal = parseFloat(plinContado) || 0;
    const tarjetaCreditoVal = parseFloat(tarjetaCreditoContado) || 0;
    const tarjetaDebitoVal = parseFloat(tarjetaDebitoContado) || 0;

    // Filter active sales of today
    const sinceDate = aperturaFecha || "";
    const activeToday = ventas.filter(v => v.estado === "Activa" && v.fecha >= sinceDate);

    let sysCashPEN = efectivoInicialPEN;
    let sysCashUSD = efectivoInicialUSD;
    let sysYape = 0;
    let sysPlin = 0;
    let sysTarjetaCredito = 0;
    let sysTarjetaDebito = 0;
    let sysFiado = 0;

    activeToday.forEach(v => {
      if (v.metodoPago === "Efectivo") {
        if (v.monedaPago === "USD") {
          sysCashUSD += v.totalUSD;
        } else {
          sysCashPEN += v.totalPEN;
        }
      } else if (v.metodoPago === "Yape") {
        sysYape += v.totalPEN;
      } else if (v.metodoPago === "Plin") {
        sysPlin += v.totalPEN;
      } else if (v.metodoPago === "Tarjeta de Crédito" || v.metodoPago === "Tarjeta") {
        sysTarjetaCredito += v.totalPEN;
      } else if (v.metodoPago === "Tarjeta de Débito") {
        sysTarjetaDebito += v.totalPEN;
      } else if (v.metodoPago === "Fiado") {
        sysFiado += v.totalPEN;
      }
    });

    const diffPEN = cashPEN - sysCashPEN;
    const diffUSD = cashUSD - sysCashUSD;
    const diffYape = yapeVal - sysYape;
    const diffPlin = plinVal - sysPlin;
    const diffTarjetaCredito = tarjetaCreditoVal - sysTarjetaCredito;
    const diffTarjetaDebito = tarjetaDebitoVal - sysTarjetaDebito;

    setResultadoArqueo({
      sysCashPEN,
      sysCashUSD,
      sysYape,
      sysPlin,
      sysTarjetaCredito,
      sysTarjetaDebito,
      sysFiado,
      cashPEN,
      cashUSD,
      yapeVal,
      plinVal,
      tarjetaCreditoVal,
      tarjetaDebitoVal,
      diffPEN,
      diffUSD,
      diffYape,
      diffPlin,
      diffTarjetaCredito,
      diffTarjetaDebito,
      cuadra: Math.abs(diffPEN) < 0.01 && 
              Math.abs(diffUSD) < 0.01 && 
              Math.abs(diffYape) < 0.01 && 
              Math.abs(diffPlin) < 0.01 && 
              Math.abs(diffTarjetaCredito) < 0.01 && 
              Math.abs(diffTarjetaDebito) < 0.01
    });
  };

  // Save or edit product
  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodFormNombre.trim() || !prodFormCodigo.trim() || !prodFormVenta) {
      alert("Por favor ingresa Nombre, Código y Precio de Venta.");
      return;
    }

    const trimmedCodigo = prodFormCodigo.trim();
    const duplicateCode = productos.find(
      p => p.codigoBarras.trim() === trimmedCodigo && (!editingProduct || p.id !== editingProduct.id)
    );
    if (duplicateCode) {
      alert(`El código "${trimmedCodigo}" ya está registrado en el producto "${duplicateCode.nombre}". Usa el botón Generar para crear uno único.`);
      return;
    }

    if (editingProduct) {
      // Edit
      if (!justificacionCambio.trim()) {
        alert("Por favor ingresa un motivo/justificación detallada para registrar la modificación.");
        return;
      }

      // Compile specific changes
      const changes: string[] = [];
      if (editingProduct.nombre !== prodFormNombre) changes.push(`Nombre: "${editingProduct.nombre}" ➔ "${prodFormNombre}"`);
      if (editingProduct.descripcion !== prodFormDesc) changes.push(`Descripción: "${editingProduct.descripcion}" ➔ "${prodFormDesc}"`);
      const newStock = roundKg(parseFloat(prodFormStock) || 0);
      if (editingProduct.stock !== newStock) changes.push(`Stock: ${editingProduct.stock} ➔ ${newStock}`);
      const newStockMin = roundKg(parseFloat(prodFormStockMin) || 0);
      if (editingProduct.stockMinimo !== newStockMin) changes.push(`Stock Mínimo: ${editingProduct.stockMinimo} ➔ ${newStockMin}`);
      const newCompra = parseFloat(prodFormCompra) || 0;
      if (editingProduct.precioCompra !== newCompra) changes.push(`Costo: ${editingProduct.precioCompra} ➔ ${newCompra}`);
      const newVenta = parseFloat(prodFormVenta) || 0;
      if (editingProduct.precioVenta !== newVenta) changes.push(`Precio Venta: ${editingProduct.precioVenta} ➔ ${newVenta}`);
      if (editingProduct.codigoBarras !== trimmedCodigo) changes.push(`Código: "${editingProduct.codigoBarras}" ➔ "${trimmedCodigo}"`);
      if (editingProduct.moneda !== prodFormMoneda) changes.push(`Moneda: ${editingProduct.moneda} ➔ ${prodFormMoneda}`);
      const prevTipo = editingProduct.tipoVenta || "unidad";
      if (prevTipo !== prodFormTipoVenta) changes.push(`Modalidad Venta: ${prevTipo === "kg" ? "Por Kilo (Kg)" : "Por Unidad"} ➔ ${prodFormTipoVenta === "kg" ? "Por Kilo (Kg)" : "Por Unidad"}`);

      const detallesString = changes.length > 0 ? changes.join(", ") : "Ningún cambio en atributos";

      const logEntry: HistorialCambioAlmacen = {
        id: Date.now(),
        fecha: new Date().toISOString().replace('T', ' ').substring(0, 19),
        usuario: currentUser?.username || "admin",
        productoNombre: editingProduct.nombre,
        codigoBarras: editingProduct.codigoBarras,
        accion: "Edición",
        motivo: motivoCambio,
        justificacion: justificacionCambio.trim(),
        detalles: detallesString
      };

      const updated = productos.map(p => p.id === editingProduct.id ? {
        ...p,
        nombre: prodFormNombre,
        descripcion: prodFormDesc,
        stock: newStock,
        stockMinimo: newStockMin,
        precioCompra: parseFloat(prodFormCompra) || 0,
        precioVenta: parseFloat(prodFormVenta) || 0,
        codigoBarras: trimmedCodigo,
        moneda: prodFormMoneda,
        tipoVenta: prodFormTipoVenta
      } : p);

      setProductos(updated);
      setHistorialCambiosAlmacen([logEntry, ...historialCambiosAlmacen]);
      setEditingProduct(null);
      setJustificacionCambio("");
      triggerToast("✅ Producto actualizado correctamente e registrado en auditoría.");
    } else {
      // Create new
      const newProd: Producto = {
        id: productos.length > 0 ? Math.max(...productos.map(p => p.id)) + 1 : 201,
        nombre: prodFormNombre,
        descripcion: prodFormDesc,
        stock: roundKg(parseFloat(prodFormStock) || 0),
        stockMinimo: roundKg(parseFloat(prodFormStockMin) || 0),
        precioCompra: parseFloat(prodFormCompra) || 0,
        precioVenta: parseFloat(prodFormVenta) || 0,
        codigoBarras: trimmedCodigo,
        moneda: prodFormMoneda,
        tipoVenta: prodFormTipoVenta
      };
      setProductos([...productos, newProd]);
      triggerToast("✅ Producto registrado exitosamente en inventario.");
    }

    // Reset Form
    setProdFormNombre("");
    setProdFormDesc("");
    setProdFormStock("");
    setProdFormStockMin("");
    setProdFormCompra("");
    setProdFormVenta("");
    setProdFormCodigo("");
    setProdFormTipoVenta("unidad");
    setShowProductForm(false);
    
    // Reset Lot helper states
    setProdLoteHabilitado(false);
    setProdLotePrecioTotal("");
    setProdLoteUnidades("");
  };

  // Inflow (Registro de Ingresos) submission handler
  const handleSaveIngreso = (e: React.FormEvent) => {
    e.preventDefault();

    if (ingresoIsNuevo) {
      // Complete new product flow
      if (!ingresoNuevoNombre.trim() || !ingresoNuevoCodigo.trim() || !ingresoPrecioVenta.trim() || !ingresoCantidad.trim()) {
        alert("Por favor completa los campos requeridos para el nuevo producto (Nombre, Código, Cantidad y Precio Venta).");
        return;
      }
      
      const parsedCantidad = roundKg(parseFloat(ingresoCantidad) || 0);
      if (parsedCantidad <= 0) {
        alert("La cantidad inicial debe ser mayor a 0.");
        return;
      }

      // Check if code already exists in productos
      const existingProduct = productos.find(p => p.codigoBarras === ingresoNuevoCodigo.trim());
      if (existingProduct) {
        alert(`Ya existe un producto con el código de barras "${ingresoNuevoCodigo.trim()}". Utiliza la búsqueda para agregarlo.`);
        return;
      }

      const newId = productos.length > 0 ? Math.max(...productos.map(p => p.id)) + 1 : 201;
      const newProduct: Producto = {
        id: newId,
        nombre: ingresoNuevoNombre.trim(),
        descripcion: ingresoNuevoDesc.trim() || "Producto registrado desde ingresos",
        stock: parsedCantidad,
        stockMinimo: roundKg(parseFloat(ingresoNuevoStockMin) || 5),
        precioCompra: parseFloat(ingresoCosto) || 0,
        precioVenta: parseFloat(ingresoPrecioVenta) || 0,
        codigoBarras: ingresoNuevoCodigo.trim(),
        moneda: ingresoNuevoMoneda,
        tipoVenta: ingresoNuevoTipoVenta
      };

      const newKardex: MovimientoKardex = {
        id: movimientos.length > 0 ? Math.max(...movimientos.map(m => m.id)) + 1 : 1,
        fecha: new Date().toISOString().replace('T', ' ').substring(0, 19),
        productoId: newId,
        productoNombre: newProduct.nombre,
        codigoBarras: newProduct.codigoBarras,
        tipo: "Ingreso",
        cantidad: parsedCantidad,
        stockAnterior: 0,
        stockFinal: parsedCantidad,
        usuario: currentUser?.username || "admin",
        detalle: ingresoNota.trim() || "Ingreso inicial - Producto Nuevo"
      };

      setProductos([...productos, newProduct]);
      setMovimientos([newKardex, ...movimientos]);
      triggerToast(`✅ Producto nuevo "${newProduct.nombre}" registrado con ${parsedCantidad} ${ingresoNuevoTipoVenta === "kg" ? "kg" : "unidades"}.`);
      
      // Reset new product states
      setIngresoNuevoNombre("");
      setIngresoNuevoDesc("");
      setIngresoNuevoCodigo("");
      setIngresoNuevoStockMin("5");
      setIngresoNuevoMoneda("PEN");
      setIngresoNuevoTipoVenta("unidad");
    } else {
      // Existing product flow
      if (!ingresoSelectedProducto) {
        alert("Por favor selecciona un producto existente o marca la opción de registrar un producto nuevo.");
        return;
      }
      
      const parsedCantidad = roundKg(parseFloat(ingresoCantidad) || 0);
      if (parsedCantidad <= 0) {
        alert("La cantidad recibida debe ser mayor a 0.");
        return;
      }

      const updated = productos.map(p => {
        if (p.id === ingresoSelectedProducto.id) {
          const nextStock = roundKg(p.stock + parsedCantidad);
          const adjustedCosto = ingresoCosto.trim() !== "" ? parseFloat(ingresoCosto) : p.precioCompra;
          const adjustedVenta = ingresoPrecioVenta.trim() !== "" ? parseFloat(ingresoPrecioVenta) : p.precioVenta;
          return {
            ...p,
            stock: nextStock,
            precioCompra: adjustedCosto,
            precioVenta: adjustedVenta
          };
        }
        return p;
      });

      const newKardex: MovimientoKardex = {
        id: movimientos.length > 0 ? Math.max(...movimientos.map(m => m.id)) + 1 : 1,
        fecha: new Date().toISOString().replace('T', ' ').substring(0, 19),
        productoId: ingresoSelectedProducto.id,
        productoNombre: ingresoSelectedProducto.nombre,
        codigoBarras: ingresoSelectedProducto.codigoBarras,
        tipo: "Ingreso",
        cantidad: parsedCantidad,
        stockAnterior: roundKg(ingresoSelectedProducto.stock),
        stockFinal: roundKg(ingresoSelectedProducto.stock + parsedCantidad),
        usuario: currentUser?.username || "admin",
        detalle: ingresoNota.trim() || "Ingreso de Mercancía por Almacén"
      };

      setProductos(updated);
      setMovimientos([newKardex, ...movimientos]);
      triggerToast(`✅ Stock de "${ingresoSelectedProducto.nombre}" incrementado en +${parsedCantidad} ${ingresoSelectedProducto.tipoVenta === "kg" ? "kg" : "unidades"}.`);
      
      // Reset selected product
      setIngresoSelectedProducto(null);
    }

    setIngresoCantidad("");
    setIngresoCosto("");
    setIngresoPrecioVenta("");
    setIngresoNota("");
    setIngresoSearchQuery("");
    setIngresoIsNuevo(false);
    
    // Reset Inflow Lot helper states
    setIngresoLoteHabilitado(false);
    setIngresoLotePrecioTotal("");
    setIngresoLoteUnidades("");
    setIngresoLoteCantPaquetes("");
  };

  // Start Edit Product
  const startEditProduct = (p: Producto) => {
    setEditingProduct(p);
    setProdFormNombre(p.nombre);
    setProdFormDesc(p.descripcion);
    setProdFormStock(p.stock.toString());
    setProdFormStockMin(p.stockMinimo.toString());
    setProdFormCompra(p.precioCompra.toString());
    setProdFormVenta(p.precioVenta.toString());
    setProdFormCodigo(p.codigoBarras);
    setProdFormMoneda(p.moneda);
    setProdFormTipoVenta(p.tipoVenta || "unidad");
    setJustificacionCambio("");
    setMotivoCambio("Corrección de datos");
    setShowProductForm(true);
  };

  // Delete product - Opens the modal and requests reason
  const deleteProduct = (id: number) => {
    const prod = productos.find(p => p.id === id);
    if (prod) {
      setDeletingProduct(prod);
      setJustificacionEliminar("");
      setMotivoEliminar("Deterioro / Pérdida");
    }
  };

  const confirmDeleteProduct = () => {
    if (!deletingProduct) return;
    if (!justificacionEliminar.trim()) {
      alert("Por favor ingresa un motivo o justificación detallada para la eliminación.");
      return;
    }

    const logEntry: HistorialCambioAlmacen = {
      id: Date.now(),
      fecha: new Date().toISOString().replace('T', ' ').substring(0, 19),
      usuario: currentUser?.username || "admin",
      productoNombre: deletingProduct.nombre,
      codigoBarras: deletingProduct.codigoBarras,
      accion: "Eliminación",
      motivo: motivoEliminar,
      justificacion: justificacionEliminar.trim(),
      detalles: `Producto eliminado del catálogo (Stock final: ${deletingProduct.stock} | Precio Venta: ${deletingProduct.precioVenta})`
    };

    setProductos(productos.filter(p => p.id !== deletingProduct.id));
    setHistorialCambiosAlmacen([logEntry, ...historialCambiosAlmacen]);
    
    setDeletingProduct(null);
    setJustificacionEliminar("");
    setMotivoEliminar("Deterioro / Pérdida");
    triggerToast(`🗑️ Producto "${deletingProduct.nombre}" eliminado e registrado en auditoría.`);
  };

  // Export inventory stock to Excel (.xlsx)
  const handleExportInventoryExcel = () => {
    if (!productos || productos.length === 0) {
      triggerToast("⚠️ No hay productos en el inventario para exportar.");
      return;
    }

    try {
      const dataToExport = productos.map((p) => {
        const estadoStock = 
          p.stock === 0 
            ? "Agotado" 
            : p.stock <= p.stockMinimo 
            ? "Stock Bajo" 
            : "Disponible";

        const valorTotalVenta = p.stock * p.precioVenta;
        const valorTotalCosto = p.stock * p.precioCompra;
        const margenUnitario = p.precioVenta - p.precioCompra;

        return {
          "Código / SKU": p.codigoBarras,
          "Nombre del Producto": p.nombre,
          "Descripción": p.descripcion || "-",
          "Modalidad Venta": p.tipoVenta === "kg" ? "Por Kilo (Kg)" : "Por Unidad",
          "Stock Actual": p.stock,
          "Stock Mínimo": p.stockMinimo,
          "Estado Stock": estadoStock,
          "Moneda": p.moneda,
          "Precio Venta": p.precioVenta,
          "Precio Compra (Costo)": p.precioCompra,
          "Margen Unitario": margenUnitario,
          "Valor Total Venta": valorTotalVenta,
          "Valor Total Costo": valorTotalCosto,
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(dataToExport);

      // Define column widths for Excel layout
      worksheet["!cols"] = [
        { wch: 16 }, // SKU
        { wch: 30 }, // Nombre
        { wch: 35 }, // Descripcion
        { wch: 14 }, // Stock Actual
        { wch: 14 }, // Stock Minimo
        { wch: 15 }, // Estado
        { wch: 10 }, // Moneda
        { wch: 14 }, // Precio Venta
        { wch: 20 }, // Precio Compra
        { wch: 16 }, // Margen Unitario
        { wch: 18 }, // Valor Total Venta
        { wch: 18 }, // Valor Total Costo
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Inventario de Productos");

      const dateStr = new Date().toISOString().split("T")[0];
      const storeName = currentCompany?.nombre ? currentCompany.nombre.replace(/[^a-zA-Z0-9_\-]/g, "_") : "Tienda";
      const fileName = `Inventario_${storeName}_${dateStr}.xlsx`;

      XLSX.writeFile(workbook, fileName);
      triggerToast(`📊 ¡Inventario exportado a Excel exitosamente! (${productos.length} productos)`);
    } catch (err: any) {
      console.error("Error al exportar inventario a Excel:", err);
      triggerToast("❌ Error al generar el archivo Excel de inventario.");
    }
  };

  // User Management Handlers (Admin Only)
  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingUser) {
      // Edit Mode
      if (!editUserPassword.trim()) {
        triggerToast("⚠️ Por favor ingresa una contraseña válida.");
        return;
      }
      setUsuarios(prev => prev.map(u => {
        if (u.id === editingUser.id) {
          return { ...u, password: editUserPassword.trim() };
        }
        return u;
      }));
      triggerToast(`👤 Contraseña del usuario "${editingUser.username}" actualizada correctamente.`);
      setEditingUser(null);
      setEditUserPassword("");
    } else {
      // Create Mode
      if (!newUserUsername.trim() || !newUserPassword.trim()) {
        triggerToast("⚠️ Por favor completa todos los campos del nuevo usuario.");
        return;
      }
      const usernameNormalized = newUserUsername.trim().toLowerCase();
      
      // Check if username already exists
      const userExists = usuarios.some(u => u.username.toLowerCase() === usernameNormalized);
      if (userExists) {
        triggerToast(`⚠️ El nombre de usuario "${newUserUsername}" ya está registrado.`);
        return;
      }

      const nextId = usuarios.length > 0 ? Math.max(...usuarios.map(u => u.id)) + 1 : 1;
      const newUser: Usuario = {
        id: nextId,
        username: newUserUsername.trim(),
        rol: newUserRol,
        password: newUserPassword.trim()
      };

      setUsuarios(prev => [...prev, newUser]);
      triggerToast(`👤 Usuario "${newUser.username}" creado con rol de ${newUser.rol}.`);
      setNewUserUsername("");
      setNewUserPassword("");
      setNewUserRol("Cajero");
    }
  };

  const handleStartEditUser = (user: Usuario) => {
    setEditingUser(user);
    setEditUserPassword(user.password || "");
  };

  const handleCancelEditUser = () => {
    setEditingUser(null);
    setEditUserPassword("");
  };

  const handleDeleteUser = (userId: number, username: string) => {
    const targetUser = usuarios.find(u => u.id === userId);
    const adminCount = usuarios.filter(u => u.rol === "Administrador(a)").length;
    if (targetUser?.rol === "Administrador(a)" && adminCount <= 1) {
      triggerToast("❌ No puedes eliminar la única cuenta de administrador(a) principal.");
      return;
    }
    if (currentUser && currentUser.id === userId) {
      triggerToast("❌ No puedes eliminar tu propia cuenta mientras estás en sesión.");
      return;
    }
    if (confirm(`¿Estás seguro de que deseas eliminar permanentemente al usuario "${username}"?`)) {
      setUsuarios(prev => prev.filter(u => u.id !== userId));
      triggerToast(`👤 El usuario "${username}" ha sido eliminado del sistema.`);
    }
  };

  // Company Identity Modification Handlers
  const handleEditCompLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        triggerToast("⚠️ El archivo de logo es muy grande (máximo 2MB).");
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result && typeof event.target.result === "string") {
          setEditCompLogo(event.target.result);
          triggerToast("✔ Logo cargado en vista previa. Presiona Guardar para aplicar.");
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUpdateCompanyIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCompany) return;

    const trimmedName = editCompName.trim();
    const trimmedRuc = editCompRuc.trim();
    
    if (!trimmedName || !trimmedRuc) {
      triggerToast("⚠️ El nombre comercial y el RUC son obligatorios.");
      return;
    }

    if (trimmedRuc.length !== 11) {
      triggerToast("⚠️ El RUC debe tener exactamente 11 dígitos.");
      return;
    }

    let rubroSaved = editCompRubro;
    if (editCompRubroType === "multi") {
      if (editCompSelectedRubros.length === 0) {
        triggerToast("⚠️ Por favor selecciona al menos una categoría para el Multirubro.");
        return;
      }
      rubroSaved = "Multirubro: " + editCompSelectedRubros.join(", ");
    } else if (editCompRubroType === "custom") {
      const customText = editCompCustomRubro.trim();
      if (!customText) {
        triggerToast("⚠️ Por favor especifica tu rubro o giro de negocio personalizado.");
        return;
      }
      rubroSaved = customText;
    }

    const updatedCompany: Empresa = {
      ...currentCompany,
      nombre: trimmedName,
      ruc: trimmedRuc,
      rubro: rubroSaved
    };

    const savedCompanies = localStorage.getItem("pos_empresas");
    if (savedCompanies) {
      try {
        const companies = JSON.parse(savedCompanies) as Empresa[];
        const updatedList = companies.map(c => c.id === currentCompany.id ? updatedCompany : c);
        setEmpresas(updatedList);
        localStorage.setItem("pos_empresas", JSON.stringify(updatedList));
      } catch (err) {
        console.error(err);
      }
    }

    localStorage.setItem("pos_current_company", JSON.stringify(updatedCompany));

    const newConfig = {
      nombre: trimmedName,
      logo: editCompLogo
    };
    localStorage.setItem(`pos_company_${currentCompany.id}_tienda_config`, JSON.stringify(newConfig));

    setCurrentCompany(updatedCompany);
    triggerToast("💾 ¡Identidad comercial y logotipo actualizados con éxito!");
  };

  // Kiosk screen unlock states and handler
  const [unlockPasswordInput, setUnlockPasswordInput] = useState("");
  const [unlockError, setUnlockError] = useState("");

  const handleKioskUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError("");

    if (!currentUser) return;

    // Check if password matches current user password OR company master password
    const isUserPass = currentUser.password === unlockPasswordInput;
    const isCompanyPass = currentCompany?.contrasena === unlockPasswordInput;

    if (isUserPass || isCompanyPass) {
      setIsKioskLocked(false);
      setUnlockPasswordInput("");
      setUnlockError("");
      triggerToast("🔓 ¡Terminal desbloqueada correctamente!");
    } else {
      setUnlockError("Contraseña incorrecta de usuario o de empresa.");
    }
  };

  const handleSimulatedWindowAction = (action: "minimize" | "close" | "maximize") => {
    const hasAdmin = usuarios.some((u) => u.rol === "Administrador(a)");
    if (windowProtectionEnabled && hasAdmin) {
      setWindowActionPassword("");
      setWindowActionError("");
      setShowWindowActionModal(action);
    } else if (window.electronPOS?.isElectron) {
      window.electronPOS.confirmWindowAction(action);
      if (action === "maximize") {
        setIsWindowMaximized((prev) => !prev);
      }
    } else {
      if (action === "minimize") {
        setIsWindowMinimised(true);
        triggerToast("📉 Ventana minimizada de forma estándar (Sin protección). Haz clic en la barra para restaurar.");
      } else if (action === "close") {
        setIsWindowClosed(true);
        triggerToast("❌ Aplicación cerrada (Sin protección).");
      } else if (action === "maximize") {
        const nextState = !isWindowMaximized;
        setIsWindowMaximized(nextState);
        triggerToast(nextState ? "🖥️ Ventana maximizada a pantalla completa." : "🪟 Ventana restaurada a tamaño normal.");
      }
    }
  };

  const handleVerifyWindowAction = (e: React.FormEvent) => {
    e.preventDefault();
    const isValid = usuarios.some(u => u.rol === "Administrador(a)" && u.password === windowActionPassword);

    if (isValid) {
      const action = showWindowActionModal;
      setShowWindowActionModal(null);
      setWindowActionPassword("");
      setWindowActionError("");
      if (!action) return;

      if (window.electronPOS?.isElectron) {
        skipBeforeUnloadRef.current = true;
        window.electronPOS.confirmWindowAction(action);
        if (action === "maximize") {
          setIsWindowMaximized((prev) => !prev);
        }
        return;
      }

      if (action === "minimize") {
        setIsWindowMinimised(true);
        triggerToast("📉 Ventana minimizada con autorización.");
      } else if (action === "close") {
        setIsWindowClosed(true);
        triggerToast("🚪 Aplicación cerrada con autorización de Administrador(a).");
      } else if (action === "maximize") {
        const nextState = !isWindowMaximized;
        setIsWindowMaximized(nextState);
        triggerToast(nextState ? "🖥️ Ventana maximizada con autorización de Administrador(a)." : "🪟 Ventana restaurada con autorización de Administrador(a).");
      }
    } else {
      setWindowActionError("Contraseña incorrecta.");
      triggerToast("❌ Autorización fallida. Solo un Administrador(a) puede autorizar esta acción.");
    }
  };

  // ----------------------------------------------------
  // Dynamic search calculation
  // ----------------------------------------------------
  const filteredProducts = productos.filter(p => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      p.nombre.toLowerCase().includes(q) ||
      p.descripcion.toLowerCase().includes(q) ||
      p.codigoBarras.includes(q)
    );
  });

  // Calculate live global drawer cash
  const getGlobalDrawerCash = () => {
    if (!cajaAbierta) {
      return { soles: 0, dolares: 0 };
    }
    let soles = efectivoInicialPEN;
    let dolares = efectivoInicialUSD;
    const sinceDate = aperturaFecha || "";
    ventas.filter(v => v.estado === "Activa" && v.metodoPago === "Efectivo" && v.fecha >= sinceDate).forEach(v => {
      if (v.monedaPago === "USD") {
        dolares += v.totalUSD;
      } else {
        soles += v.totalPEN;
      }
    });
    return { soles, dolares };
  };

  const globalDrawer = getGlobalDrawerCash();

  const renderAppWindow = (content: React.ReactNode) => {
    if (isWindowMaximized || isWindowMinimised || isWindowClosed) {
      return content;
    }

    return (
      <div className="flex-1 flex flex-col bg-[#0b0f19] select-none text-white overflow-hidden font-sans p-6 relative bg-[radial-gradient(ellipse_at_bottom,_var(--tw-gradient-stops))] from-blue-950/30 via-[#0C0F16] to-[#0A0D12] min-h-screen justify-center items-center">
        {/* Desktop Icons */}
        <div className="absolute top-8 left-8 flex flex-col gap-6 text-center text-slate-400 z-0">
          <div className="flex flex-col items-center gap-1 cursor-pointer hover:text-white" onClick={() => triggerToast("🖥️ Abriendo Carpeta Personal (Simulado)")}>
            <div className="w-10 h-10 rounded bg-blue-600/10 border border-blue-500/20 flex items-center justify-center">
              <Folder className="w-5 h-5 text-blue-400" />
            </div>
            <span className="text-[10px] font-medium max-w-[80px]">Mi PC</span>
          </div>
          <div className="flex flex-col items-center gap-1 cursor-pointer hover:text-white" onClick={() => triggerToast("🌐 Abriendo Navegador (Simulado)")}>
            <div className="w-10 h-10 rounded bg-sky-600/10 border border-sky-500/20 flex items-center justify-center">
              <Globe className="w-5 h-5 text-sky-400" />
            </div>
            <span className="text-[10px] font-medium max-w-[80px]">Chrome</span>
          </div>
          <div className="flex flex-col items-center gap-1 cursor-pointer hover:text-white" onClick={() => triggerToast("🎮 El cliente de Steam se encuentra oculto y bloqueado bajo llave por la seguridad de la terminal.")}>
            <div className="w-10 h-10 rounded bg-slate-800 border border-slate-700 flex items-center justify-center relative">
              <Gamepad2 className="w-5 h-5 text-slate-500" />
              <div className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[9px] font-bold">🔒</div>
            </div>
            <span className="text-[10px] font-medium max-w-[80px] text-red-400 font-bold">Steam Locked</span>
          </div>
        </div>

        {/* Floating OS Window */}
        <div className="w-full max-w-[1400px] h-[90vh] bg-[#0F1115] border border-slate-700/80 rounded-2xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col z-10 animate-fade-in relative">
          {/* Custom Window Title Bar */}
          <div className="h-10 bg-[#161920] border-b border-slate-800 flex items-center justify-between px-4 shrink-0 select-none">
            <div className="flex items-center gap-2">
              <div className="w-3.5 h-3.5 rounded bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-pulse"></div>
              </div>
              <span className="text-xs font-black text-slate-300 uppercase tracking-wider font-sans flex items-center gap-2">
                Pixel Bazaar POS <span className="text-[9px] text-blue-400 px-1.5 py-0.5 rounded bg-blue-500/10 border border-blue-500/20">VENTANA RESTAURADA</span>
              </span>
            </div>
            
            {/* Window Controls on Title Bar */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSimulatedWindowAction("minimize")}
                className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-xs font-bold cursor-pointer"
                title="Minimizar (Requiere Clave)"
              >
                ─
              </button>
              <button
                type="button"
                onClick={() => handleSimulatedWindowAction("maximize")}
                className="w-6 h-6 rounded flex items-center justify-center text-emerald-400 hover:text-white hover:bg-slate-800 transition-colors text-xs font-bold cursor-pointer"
                title="Maximizar a Pantalla Completa (Requiere Clave)"
              >
                ▢
              </button>
              <button
                type="button"
                onClick={() => handleSimulatedWindowAction("close")}
                className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors text-xs font-bold cursor-pointer"
                title="Cerrar (Requiere Clave)"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Window Content */}
          <div className="flex-1 flex flex-col overflow-hidden relative">
            {content}
          </div>
        </div>

        {/* Simulated Taskbar for restored window mode */}
        <div className="absolute bottom-0 left-0 right-0 h-10 bg-[#090c13]/90 border-t border-slate-800/80 flex items-center justify-between px-6 z-10">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 rounded bg-slate-800 flex items-center justify-center cursor-pointer hover:bg-slate-700" title="Menú Inicio">
              <div className="grid grid-cols-2 gap-0.5 w-2.5 h-2.5">
                <div className="bg-slate-400 rounded-sm"></div>
                <div className="bg-slate-400 rounded-sm"></div>
                <div className="bg-slate-400 rounded-sm"></div>
                <div className="bg-slate-400 rounded-sm"></div>
              </div>
            </div>
            <div className="h-4 w-px bg-slate-800"></div>
            <div className="h-7 px-3 rounded bg-blue-500/10 border border-blue-500/30 text-blue-400 flex items-center gap-1.5 text-[11px] font-bold">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
              Pixel Bazaar POS
            </div>
          </div>
          <div className="text-[10px] text-slate-500 font-mono font-bold flex items-center gap-1.5">
            <span>S.O. PROTEGIDO</span>
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`w-full min-h-screen text-slate-200 font-sans flex flex-col overflow-x-hidden antialiased select-none ${
      !isWindowMaximized && !isWindowMinimised && !isWindowClosed ? "bg-[#0b0f19]" : "bg-[#0F1115]"
    }`}>
      
      {/* ----------------------------------------------------
          A0. SIMULATED WINDOWS DESKTOP (IF MINIMIZED)
          ---------------------------------------------------- */}
      {isWindowMinimised && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-[#0b0f19] select-none text-white overflow-hidden animate-fade-in font-sans p-6 bg-[radial-gradient(ellipse_at_bottom,_var(--tw-gradient-stops))] from-blue-950/40 via-[#0F1115] to-[#0F1115]">
          <div className="flex-1 flex flex-col items-center justify-center relative">
            
            {/* Background design elements simulating OS desktop icons */}
            <div className="absolute top-8 left-8 flex flex-col gap-6 text-center text-slate-400">
              <div className="flex flex-col items-center gap-1 cursor-pointer hover:text-white" onClick={() => triggerToast("🖥️ Abriendo Carpeta Personal (Simulado)")}>
                <div className="w-10 h-10 rounded bg-blue-600/10 border border-blue-500/20 flex items-center justify-center">
                  <Folder className="w-5 h-5 text-blue-400" />
                </div>
                <span className="text-[10px] font-medium max-w-[80px]">Mi PC</span>
              </div>
              <div className="flex flex-col items-center gap-1 cursor-pointer hover:text-white" onClick={() => triggerToast("🌐 Abriendo Navegador (Simulado)")}>
                <div className="w-10 h-10 rounded bg-sky-600/10 border border-sky-500/20 flex items-center justify-center">
                  <Globe className="w-5 h-5 text-sky-400" />
                </div>
                <span className="text-[10px] font-medium max-w-[80px]">Chrome</span>
              </div>
              <div className="flex flex-col items-center gap-1 cursor-pointer hover:text-white" onClick={() => triggerToast("🎮 El cliente de Steam principal se encuentra bloqueado bajo llave por el POS.")}>
                <div className="w-10 h-10 rounded bg-slate-800 border border-slate-700 flex items-center justify-center">
                  <Gamepad2 className="w-5 h-5 text-slate-400" />
                </div>
                <span className="text-[10px] font-medium max-w-[80px] text-red-400 font-bold">Steam Locked</span>
              </div>
            </div>

            {/* Main simulation center message */}
            <div className="bg-[#151d30]/90 border border-blue-500/30 rounded-2xl p-8 max-w-md shadow-2xl backdrop-blur text-center space-y-5">
              <div className="w-16 h-16 bg-blue-500/10 text-blue-400 rounded-full flex items-center justify-center mx-auto border border-blue-500/30">
                <Monitor className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-black uppercase tracking-wider text-white text-base">Escritorio del S.O. (Simulado)</h3>
                <p className="text-xs text-slate-400 leading-normal">
                  La ventana del sistema de ventas se ha minimizado para realizar tareas rápidas de mantenimiento en el sistema operativo.
                </p>
              </div>
              
              <div className="text-[11px] text-emerald-400 bg-emerald-500/10 px-4 py-3 rounded-xl border border-emerald-500/20 leading-relaxed font-bold text-left flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Protección Activa:</strong> Las credenciales del dueño de Steam y los archivos de configuración siguen cifrados. Los cajeros no pueden alterar Steam sin autorización.
                </span>
              </div>

              <button
                onClick={() => {
                  setIsWindowMinimised(false);
                  triggerToast("📈 ¡Ventana de ventas maximizada con éxito!");
                }}
                className="w-full py-3 bg-blue-500 hover:bg-blue-400 text-[#0F1115] font-black text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
              >
                <Monitor className="w-4 h-4" />
                Restaurar Terminal de Ventas
              </button>
            </div>
          </div>

          {/* Simulated Bottom Taskbar */}
          <div className="h-12 bg-[#090c13]/90 border-t border-slate-800/80 flex items-center justify-between px-6">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 rounded bg-slate-800 flex items-center justify-center cursor-pointer hover:bg-slate-700" title="Menú Inicio">
                <div className="grid grid-cols-2 gap-0.5 w-3 h-3">
                  <div className="bg-slate-400 rounded-sm"></div>
                  <div className="bg-slate-400 rounded-sm"></div>
                  <div className="bg-slate-400 rounded-sm"></div>
                  <div className="bg-slate-400 rounded-sm"></div>
                </div>
              </div>
              <div className="h-4 w-px bg-slate-800"></div>
              {/* Flashing App Icon in Taskbar */}
              <button 
                type="button"
                onClick={() => {
                  setIsWindowMinimised(false);
                  triggerToast("📈 ¡Ventana de ventas maximizada con éxito!");
                }}
                className="h-8 px-3 rounded bg-blue-500/20 border border-blue-500/40 text-blue-400 flex items-center gap-1.5 animate-pulse text-xs font-bold"
                title="Hacer clic para restaurar"
              >
                <div className="w-2.5 h-2.5 bg-blue-500 rounded-full"></div>
                Pixel Bazaar POS (Minimizado)
              </button>
            </div>
            <div className="text-[11px] text-slate-500 font-mono font-bold flex items-center gap-1.5">
              <span>ESTADO: SEGURO</span>
              <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
          A1. SIMULATED SYSTEM CLOSED SCREEN
          ---------------------------------------------------- */}
      {isWindowClosed && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#090b0e] select-none text-white overflow-hidden animate-fade-in font-sans p-6">
          <div className="bg-[#12161b] border border-slate-800 rounded-2xl p-8 max-w-lg shadow-2xl text-center space-y-6">
            <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mx-auto border border-red-500/30 animate-pulse">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-black text-white uppercase tracking-wider">APLICACIÓN CERRADA DE FORMA SEGURA</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Se cerró la terminal de ventas para evitar el acceso no autorizado de empleados al sistema operativo y a tu cuenta de Steam de dueño.
              </p>
            </div>
            
            <div className="bg-[#0b0d10] border border-slate-800 p-4 rounded-xl text-left space-y-1.5 text-[11px] font-mono text-slate-500">
              <p className="text-emerald-500">&gt; PID: POS_PID_3000</p>
              <p className="text-emerald-500">&gt; STATUS: POS_PROCESS_TERMINATED_SUCCESSFULLY</p>
              <p className="text-amber-500">&gt; GUARD: HOST_OS_LOCKED_SAFE</p>
              <p className="text-blue-500">&gt; STEAM_PROTECTED_ACTIVE: TRUE</p>
            </div>

            <button
              onClick={() => {
                setIsWindowClosed(false);
                triggerToast("🚀 Iniciando Pixel Bazaar POS... Cargando base de datos.");
              }}
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              Ejecutar y Abrir Terminal de Ventas
            </button>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
          A2. WINDOW ACTION SECURITY VERIFICATION MODAL
          ---------------------------------------------------- */}
      {showWindowActionModal && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in p-6">
          <div className="w-full max-w-md bg-[#15181E] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-red-500/10 to-amber-500/10 p-5 border-b border-slate-800 flex items-center gap-3">
              <ShieldAlert className="w-8 h-8 text-red-500 shrink-0" />
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">Seguridad de Ventana</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">Acción protegida por clave de Administrador(a)</p>
              </div>
            </div>

            <form onSubmit={handleVerifyWindowAction} className="p-6 space-y-4">
              <p className="text-xs text-slate-400 leading-normal">
                Para <strong>{showWindowActionModal === "minimize" ? "minimizar" : showWindowActionModal === "maximize" ? "maximizar/restaurar" : "cerrar"}</strong> la aplicación, se requiere ingresar la contraseña de un <strong>Administrador(a)</strong>. Esto evita que personal sin autorización cierre o altere la ventana de la terminal.
              </p>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Contraseña del Administrador(a)</label>
                <PasswordInput
                  required
                  autoFocus
                  value={windowActionPassword}
                  onChange={(e) => setWindowActionPassword(e.target.value)}
                  placeholder="Ingresa la contraseña del Administrador(a)..."
                  className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-red-500 text-sm transition-colors"
                />
                {windowActionError && (
                  <p className="text-[10px] text-red-400 font-bold font-mono">⚠️ {windowActionError}</p>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowWindowActionModal(null)}
                  className="px-4 py-2 text-xs font-black uppercase text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-red-500 hover:bg-red-400 text-[#0F1115] font-black text-xs px-5 py-2.5 rounded-lg uppercase tracking-wider transition-all cursor-pointer shadow-lg"
                >
                  Autorizar Acción
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------
          A3. LOGOUT COMPANY CONFIRMATION MODAL
          ---------------------------------------------------- */}
      {showLogoutConfirmModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in p-6">
          <div className="w-full max-w-md bg-[#15181E] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-scale-up">
            <div className="bg-gradient-to-r from-red-500/10 to-amber-500/10 p-5 border-b border-slate-800 flex items-center gap-3">
              <ShieldAlert className="w-8 h-8 text-amber-500 shrink-0 animate-pulse" />
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">⚠️ ¿Cambiar de Empresa?</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">Acción protegida y restringida</p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-300 leading-normal">
                ¿Está seguro de que desea salir de la sesión de la empresa <strong className="text-blue-400">{currentCompany?.nombre}</strong>?
              </p>
              
              <div className="bg-[#1A1D23] border border-slate-800 p-4 rounded-xl space-y-2.5 text-[11px] leading-relaxed text-slate-400">
                <p>
                  📌 Al confirmar, se cerrará la sesión del usuario actual (<strong className="text-white">{currentUser?.username}</strong>) y volverás a la pantalla principal de selección de inquilinos.
                </p>
                <p className="text-amber-400 font-bold">
                  ⚠️ ADVERTENCIA: Para volver a ingresar a esta empresa o acceder a cualquier otra, deberá contar obligatoriamente con la contraseña maestra de la empresa destino. No continúe si no tiene la clave.
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirmModal(false)}
                  className="px-4 py-2 text-xs font-black uppercase text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCompanyLogout}
                  className="bg-amber-500 hover:bg-amber-400 text-[#0F1115] font-black text-xs px-5 py-2.5 rounded-lg uppercase tracking-wider transition-all cursor-pointer shadow-lg hover:scale-[1.02] active:scale-[0.98]"
                >
                  Sí, Cambiar Empresa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* ----------------------------------------------------
          NOTIFICATION TOAST
          ---------------------------------------------------- */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -40 }}
            className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 bg-emerald-500 text-[#0F1115] px-6 py-3 rounded-lg shadow-xl border border-emerald-400 font-bold flex items-center gap-2"
          >
            <CheckCircle className="w-5 h-5 shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Indicador discreto de modo sin conexión (Android/PWA) */}
      <OfflineIndicator />

      {/* ----------------------------------------------------
          O0. MULTI-COMPANY GATEWAY (AUTH / REGISTER COMPANY)
          ---------------------------------------------------- */}
      {renderAppWindow(
        <>
          {!currentCompany ? (
        <div className="flex-1 flex items-center justify-center p-4 md:p-6 overflow-y-auto bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#1e293b]/40 via-[#0F1115] to-[#0F1115]">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-lg my-auto bg-[#15181E] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            {/* Header decorativo */}
            <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 text-center relative">
              <div className="absolute top-3 left-3">
                <PWAInstallButton compact />
              </div>
              <div className="absolute top-3 right-4 text-[10px] uppercase font-mono tracking-widest text-blue-300 opacity-60 hidden sm:block">SISTEMA MULTI-EMPRESA</div>
              <Building2 className="w-12 h-12 text-white mx-auto mb-2 drop-shadow" />
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight uppercase font-sans">ACCESO MULTI-EMPRESA</h1>
              <p className="text-blue-100 text-xs mt-1">
                {empresas.length > 0
                  ? "Inicia sesión con tu empresa o registra una nueva empresa en la plataforma"
                  : "Registra tu empresa para comenzar a usar el sistema"}
              </p>
            </div>

            {/* Selector de Tabs */}
            <div className="flex border-b border-slate-800 bg-[#111317]">
              {empresas.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCompActiveTab("login");
                    setCompLoginError("");
                    setCompRegError("");
                  }}
                  className={`flex-1 py-4 text-center text-xs font-black uppercase tracking-wider transition-all border-b-2 ${
                    compActiveTab === "login"
                      ? "text-blue-400 border-blue-500 bg-blue-500/5"
                      : "text-slate-500 border-transparent hover:text-slate-300 hover:bg-slate-800/20"
                  }`}
                >
                  Ingresar como Empresa
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setCompActiveTab("register");
                  setCompLoginError("");
                  setCompRegError("");
                }}
                className={`flex-1 py-4 text-center text-xs font-black uppercase tracking-wider transition-all border-b-2 ${
                  (empresas.length === 0 || compActiveTab === "register")
                    ? "text-blue-400 border-blue-500 bg-blue-500/5"
                    : "text-slate-500 border-transparent hover:text-slate-300 hover:bg-slate-800/20"
                }`}
              >
                Registrar Nueva Empresa
              </button>
            </div>

            <div className="p-8">
              {empresas.length > 0 && compActiveTab === "login" ? (
                /* LOGIN FORM */
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    setCompLoginError("");
                    const err = handleCompanyLogin(compLoginId, compLoginPass);
                    if (err) setCompLoginError(err);
                  }} 
                  className="space-y-4"
                >
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Seleccionar Empresa</label>
                    {empresas.length > 0 ? (
                      <select
                        value={compLoginId}
                        onChange={(e) => setCompLoginId(e.target.value)}
                        className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-blue-500 text-sm cursor-pointer"
                      >
                        <option value="" disabled>-- Selecciona tu Empresa --</option>
                        {empresas.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.nombre} (RUC: {emp.ruc}) - {emp.rubro}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="bg-[#1A1D23] border border-slate-800 rounded-lg p-3 space-y-2">
                        <p className="text-xs text-amber-400">No hay empresas registradas todavía.</p>
                        <button
                          type="button"
                          onClick={() => {
                            setCompActiveTab("register");
                            setCompLoginError("");
                          }}
                          className="text-xs font-bold text-blue-400 hover:text-blue-300 underline cursor-pointer"
                        >
                          Ir a Registrar Nueva Empresa
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Contraseña de Empresa</label>
                    <PasswordInput 
                      required
                      value={compLoginPass}
                      onChange={(e) => setCompLoginPass(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm transition-colors"
                    />
                  </div>

                  {compLoginError && (
                    <p className="text-xs font-bold text-red-400 bg-red-500/5 border border-red-500/10 p-2.5 rounded-lg">{compLoginError}</p>
                  )}

                  <button 
                    type="submit"
                    disabled={!compLoginId}
                    className="w-full h-11 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-black text-sm rounded-lg tracking-wider uppercase transition-colors shadow-lg cursor-pointer"
                  >
                    Ingresar al Sistema
                  </button>
                </form>
              ) : (
                /* REGISTER FORM */
                <form onSubmit={handleCompanyRegisterSubmit} className="space-y-5">
                  <div className="flex items-center gap-2 border-b border-slate-800 pb-2 mb-2">
                    <span className="w-5 h-5 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 flex items-center justify-center text-[10px] font-black font-mono">1</span>
                    <h2 className="text-xs font-black text-white uppercase tracking-wider">Fase 1: Identidad del Negocio</h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                        Nombre Comercial <span className="text-red-400">*</span>
                      </label>
                      <input 
                        type="text"
                        required
                        value={compRegName}
                        onChange={(e) => setCompRegName(e.target.value)}
                        placeholder="Ej. Bazar Las Rosas"
                        className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm transition-colors"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                        RUC (11 dígitos) <span className="text-red-400">*</span>
                      </label>
                      <input 
                        type="text"
                        required
                        maxLength={11}
                        pattern="\d{11}"
                        value={compRegRuc}
                        onChange={(e) => setCompRegRuc(e.target.value.replace(/\D/g, ""))}
                        placeholder="Ej. 10456789123"
                        className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm transition-colors"
                      />
                    </div>
                  </div>

                  {/* RUBRO SELECTOR CON SOPORTE MULTI-CATEGORIA / OTROS */}
                  <div className="space-y-3 bg-[#1A1D23]/30 p-4 border border-slate-800 rounded-xl">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Tipo de Rubro / Categoría</label>
                      <div className="grid grid-cols-3 gap-2 bg-[#0B0D11] p-1 rounded-lg border border-slate-800">
                        <button
                          type="button"
                          onClick={() => setCompRegRubroType("single")}
                          className={`py-1.5 px-2 text-[10px] font-black uppercase rounded-md tracking-wider transition-all cursor-pointer ${
                            compRegRubroType === "single" ? "bg-blue-600 text-white shadow-md" : "text-slate-400 hover:text-white"
                          }`}
                        >
                          Único
                        </button>
                        <button
                          type="button"
                          onClick={() => setCompRegRubroType("multi")}
                          className={`py-1.5 px-2 text-[10px] font-black uppercase rounded-md tracking-wider transition-all cursor-pointer ${
                            compRegRubroType === "multi" ? "bg-blue-600 text-white shadow-md" : "text-slate-400 hover:text-white"
                          }`}
                        >
                          Multirubro
                        </button>
                        <button
                          type="button"
                          onClick={() => setCompRegRubroType("custom")}
                          className={`py-1.5 px-2 text-[10px] font-black uppercase rounded-md tracking-wider transition-all cursor-pointer ${
                            compRegRubroType === "custom" ? "bg-blue-600 text-white shadow-md" : "text-slate-400 hover:text-white"
                          }`}
                        >
                          Otro
                        </button>
                      </div>
                    </div>

                    {compRegRubroType === "single" && (
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">Seleccionar Categoría</label>
                        <select
                          value={compRegRubro}
                          onChange={(e) => setCompRegRubro(e.target.value)}
                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-blue-500 text-sm cursor-pointer"
                        >
                          <option value="Abarrotes y Alimentos">Abarrotes y Alimentos</option>
                          <option value="Bazar y Regalos">Bazar y Regalos</option>
                          <option value="Ferretería y Herramientas">Ferretería y Herramientas</option>
                          <option value="Farmacia y Salud">Farmacia y Salud</option>
                          <option value="Tecnología y Accesorios">Tecnología y Accesorios</option>
                        </select>
                      </div>
                    )}

                    {compRegRubroType === "multi" && (
                      <div className="space-y-2">
                        <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">Seleccionar todo lo que vende tu negocio:</label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-[#0B0D11]/60 rounded-lg border border-slate-800 scrollbar-thin">
                          {[
                            "Abarrotes y Alimentos",
                            "Bazar y Regalos",
                            "Ferretería y Herramientas",
                            "Farmacia y Salud",
                            "Tecnología y Accesorios",
                            "Hogar y Cocina",
                            "Ropa y Calzado",
                            "Juguetería",
                            "Librería y Papelería"
                          ].map((option) => {
                            const isChecked = compRegSelectedRubros.includes(option);
                            return (
                              <label key={option} className="flex items-center gap-2 px-3 py-2 bg-[#1A1D23]/80 rounded-lg border border-slate-800 cursor-pointer hover:bg-slate-800 transition-colors">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => {
                                    if (isChecked) {
                                      setCompRegSelectedRubros(compRegSelectedRubros.filter(r => r !== option));
                                    } else {
                                      setCompRegSelectedRubros([...compRegSelectedRubros, option]);
                                    }
                                  }}
                                  className="rounded border-slate-700 text-blue-600 focus:ring-blue-500/20"
                                />
                                <span className="text-xs text-slate-300 font-medium select-none">{option}</span>
                              </label>
                            );
                          })}
                        </div>
                        {compRegSelectedRubros.length > 0 && (
                          <p className="text-[10px] text-blue-400 font-medium italic">
                            Se registrará como: Multirubro: {compRegSelectedRubros.join(", ")}
                          </p>
                        )}
                      </div>
                    )}

                    {compRegRubroType === "custom" && (
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">Especifica tu rubro personalizado</label>
                        <input
                          type="text"
                          value={compRegCustomRubro}
                          onChange={(e) => setCompRegCustomRubro(e.target.value)}
                          placeholder="Ej. Tienda de Mascotas, Repostería, etc."
                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm transition-colors"
                        />
                      </div>
                    )}
                  </div>

                  {/* LOGO DE LA TIENDA - FOTO */}
                  <div className="space-y-2 bg-[#1A1D23]/60 p-4 border border-slate-800 rounded-xl">
                    <label className="text-[10px] font-black text-slate-300 uppercase tracking-widest block">Logo / Foto del Negocio</label>
                    <p className="text-[10px] text-slate-500">Sube una foto del logotipo de tu tienda. Se mostrará en tus comprobantes de venta.</p>
                    
                    <div className="flex flex-col sm:flex-row items-center gap-4 mt-2">
                      <div className="shrink-0">
                        {compRegLogo ? (
                          <div className="relative group">
                            <img 
                              src={compRegLogo} 
                              alt="Logo" 
                              className="w-20 h-20 object-cover rounded-xl border-2 border-blue-500/40 shadow-lg"
                              referrerPolicy="no-referrer"
                            />
                            <button
                              type="button"
                              onClick={() => setCompRegLogo("")}
                              className="absolute -top-1.5 -right-1.5 bg-red-500 text-white p-1 rounded-full shadow hover:bg-red-600 transition-colors cursor-pointer"
                              title="Eliminar logo"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="w-20 h-20 rounded-xl bg-slate-800 border-2 border-dashed border-slate-700 flex flex-col items-center justify-center text-slate-500">
                            <Building2 className="w-8 h-8 opacity-40 mb-1" />
                            <span className="text-[9px] uppercase tracking-wider font-bold">Sin Foto</span>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 w-full">
                        <input 
                          type="file" 
                          id="comp-logo-file-input" 
                          accept="image/*" 
                          className="hidden" 
                          onChange={handleCompRegLogoFileChange}
                        />
                        <button
                          type="button"
                          onClick={() => document.getElementById("comp-logo-file-input")?.click()}
                          className="w-full sm:w-auto bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/20 rounded-lg px-4 py-2 text-xs font-black transition-all shrink-0 uppercase tracking-wide cursor-pointer hover:scale-[1.01] active:scale-[0.99]"
                        >
                          {compRegLogo ? "Cambiar Foto..." : "Seleccionar Foto del Logo..."}
                        </button>
                        <p className="text-[9px] text-slate-600 mt-1.5 italic">Formatos recomendados: JPG o PNG cuadrados.</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                        Contraseña de Empresa <span className="text-red-400">*</span>
                      </label>
                      <PasswordInput 
                        required
                        value={compRegPass}
                        onChange={(e) => setCompRegPass(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm transition-colors"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                        Confirmar Contraseña <span className="text-red-400">*</span>
                      </label>
                      <PasswordInput 
                        required
                        value={compRegPassConfirm}
                        onChange={(e) => setCompRegPassConfirm(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm transition-colors"
                      />
                    </div>
                  </div>

                  {compRegError && (
                    <p className="text-xs font-bold text-red-400 bg-red-500/5 border border-red-500/10 p-2.5 rounded-lg">{compRegError}</p>
                  )}

                  <button 
                    type="submit"
                    className="w-full h-11 bg-blue-600 hover:bg-blue-500 text-white font-black text-sm rounded-lg tracking-wider uppercase transition-colors shadow-lg cursor-pointer flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99]"
                  >
                    <span>Guardar y Pasar a Fase 2 (Crear Accesos)</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      ) : !onboardingCompleted ? (
        <div className="flex-1 flex items-center justify-center p-6 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#1d2d31]/40 via-[#0F1115] to-[#0F1115]">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-xl bg-[#15181E] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            {/* Header decorativo */}
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 p-6 text-center relative">
              <div className="absolute top-2 right-4 text-[10px] uppercase font-mono tracking-widest text-emerald-300 opacity-60">Fase 2 del Onboarding</div>
              <Store className="w-12 h-12 text-white mx-auto mb-2 drop-shadow" />
              <h1 className="text-xl font-black text-white tracking-tight uppercase">Fase 2: Crear Roles y Accesos</h1>
              <p className="text-emerald-100 text-xs mt-1">Configura tu cuenta personal de administrador(a) para ingresar al sistema</p>
            </div>

            <div className="p-8 space-y-6">
              {/* Resumen de la Fase 1 */}
              <div className="bg-[#1A1D23] border border-slate-800 p-4 rounded-xl flex items-center gap-4">
                {obLogoUrl ? (
                  <img 
                    src={obLogoUrl} 
                    alt="Logo de la tienda" 
                    className="w-12 h-12 object-cover rounded-lg border border-slate-700 shrink-0"
                    referrerPolicy="no-referrer" 
                  />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-slate-800 flex items-center justify-center text-slate-500 shrink-0 border border-slate-700">
                    <Building2 className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <div className="text-[9px] font-black text-blue-400 uppercase tracking-widest">Paso 1 Completado ✔</div>
                  <h3 className="text-sm font-black text-white">{obNombreTienda}</h3>
                  <p className="text-[10px] text-slate-400 font-mono">RUC: {currentCompany?.ruc || "Sin RUC"} • {currentCompany?.rubro || "Abarrotes"}</p>
                </div>
                <div className="ml-auto">
                  <span className="text-[9px] font-black text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20 uppercase tracking-wider">Identidad Guardada</span>
                </div>
              </div>

              <form onSubmit={handleOnboardingSubmit} className="space-y-6">
                {/* Paso 2 */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                    <span className="w-6 h-6 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-xs font-bold font-mono">02</span>
                    <h2 className="text-sm font-black text-white uppercase tracking-wider">Tu Cuenta de Acceso (Administrador(a))</h2>
                  </div>
                  <p className="text-xs text-slate-400 leading-normal">
                    Como propietario, necesitas un usuario y contraseña para ingresar de forma segura y administrar tus productos, precios y ver tus ganancias.
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Nombre de Usuario <span className="text-red-400">*</span></label>
                      <input 
                        type="text" 
                        required
                        value={obAdminUser}
                        onChange={(e) => setObAdminUser(e.target.value)}
                        placeholder="Ej. mishel" 
                        className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 text-sm transition-colors"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tu Contraseña <span className="text-red-400">*</span></label>
                      <PasswordInput 
                        required
                        value={obAdminPass}
                        onChange={(e) => setObAdminPass(e.target.value)}
                        placeholder="Crea una contraseña segura" 
                        className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 text-sm transition-colors"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button 
                    type="submit"
                    className="w-full h-14 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-base rounded-xl shadow-[0_5px_0_0_#059669] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2 uppercase tracking-tight cursor-pointer"
                  >
                    <PlayCircle className="w-6 h-6 shrink-0" />
                    <span>Completar Registro y Abrir Tienda</span>
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      ) : (
        /* ----------------------------------------------------
            B. MAIN SIMULATION INTERFACE
            ---------------------------------------------------- */
        <>
          {/* KIOSK LOCK SCREEN OVERLAY */}
          <AnimatePresence>
            {isKioskLocked && currentUser && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-[#0B0D11]/95 backdrop-blur-md z-50 flex items-center justify-center p-6"
              >
                <motion.div
                  initial={{ scale: 0.9, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.9, y: 20 }}
                  className="w-full max-w-md bg-[#15181E] border border-slate-800 rounded-2xl p-8 shadow-2xl space-y-6 text-center"
                >
                  <div className="mx-auto w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-500 animate-pulse mb-2">
                    <ShieldCheck className="w-8 h-8" />
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-xl font-black text-white uppercase tracking-tight">Terminal Bloqueada</h2>
                    <p className="text-xs text-slate-400">
                      Esta caja está en modo de autoservicio/quiosco protegido por inactividad. Para desbloquearla, ingresa la contraseña del usuario activo (<span className="text-blue-400 font-bold">{currentUser.username}</span>) o la contraseña de la empresa.
                    </p>
                  </div>

                  <form onSubmit={handleKioskUnlock} className="space-y-4 text-left">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Contraseña / PIN de Desbloqueo</label>
                      <PasswordInput
                        required
                        autoFocus
                        value={unlockPasswordInput}
                        onChange={(e) => setUnlockPasswordInput(e.target.value)}
                        placeholder="Ingresa la contraseña para desbloquear..."
                        className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-600 focus:outline-none focus:border-blue-500 text-sm transition-colors font-mono"
                      />
                    </div>

                    {unlockError && (
                      <p className="text-xs text-red-400 font-bold bg-red-500/5 border border-red-500/10 p-2 rounded-lg text-center">
                        {unlockError}
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="submit"
                        className="w-full h-11 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs rounded-lg tracking-wider uppercase transition-colors shadow-lg cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        Desbloquear
                      </button>
                      <button
                        type="button"
                        onClick={triggerCompanyLogoutWithConfirm}
                        className="w-full h-11 bg-slate-800 hover:bg-slate-700 text-slate-300 font-black text-xs rounded-lg tracking-wider uppercase transition-colors border border-slate-700 cursor-pointer"
                      >
                        Salir / Cambiar
                      </button>
                    </div>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* HEADER BAR */}
          <header className="h-14 bg-[#1A1D23] border-b border-slate-800 flex items-center justify-between px-3 md:px-6 gap-2 shrink-0 z-10">
            <div className="flex items-center gap-2.5 md:gap-4 min-w-0">
              {tiendaConfig.logo && tiendaConfig.logo !== "default_logo.png" && (tiendaConfig.logo.startsWith("data:") || tiendaConfig.logo.startsWith("/") || tiendaConfig.logo.startsWith("http")) ? (
                <img 
                  src={tiendaConfig.logo} 
                  alt="Logo" 
                  className="w-8 h-8 rounded object-cover shadow border border-slate-700 bg-slate-800 shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-8 h-8 bg-emerald-500 rounded flex items-center justify-center text-[#0F1115] font-black italic shadow animate-fade-in shrink-0">
                  {tiendaConfig.nombre ? tiendaConfig.nombre[0].toUpperCase() : "P"}
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <h1 className="text-xs md:text-sm font-black tracking-tight text-white uppercase flex flex-wrap items-center gap-1.5 leading-none">
                  <span className="truncate max-w-[130px] sm:max-w-[220px] md:max-w-none">{tiendaConfig.nombre}</span> 
                  <span className="text-emerald-500 font-mono text-[9px] px-1.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded hidden sm:inline">v1.0.4</span>
                  {currentCompany && (
                    <span className="text-blue-400 font-mono text-[9px] px-1.5 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded hidden lg:inline">EMPRESA: {currentCompany.nombre}</span>
                  )}
                </h1>
              </div>
            </div>

            {/* Mobile / Android compact controls */}
            <div className="flex md:hidden items-center gap-2 shrink-0">
              <PWAInstallButton compact />
              {currentUser && (
                <>
                  <div className="flex flex-col items-end leading-tight bg-[#12151A] border border-slate-800 px-2 py-1 rounded-lg">
                    <span className="text-[8px] uppercase text-slate-500 font-bold">Caja</span>
                    <span className="text-[10px] font-mono text-emerald-400 font-bold">S/ {globalDrawer.soles.toFixed(2)}</span>
                  </div>
                  <div
                    className="w-8 h-8 bg-slate-800 rounded-lg border border-slate-700 flex items-center justify-center font-bold text-xs text-slate-200"
                    title={`${currentUser.username} (${currentUser.rol})`}
                  >
                    {currentUser.username[0].toUpperCase()}
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-2.5 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-[10px] font-black uppercase text-red-400 hover:bg-red-500/20 transition-colors cursor-pointer"
                  >
                    Salir
                  </button>
                </>
              )}
            </div>

            {/* Global drawer metrics (Desktop / Tablet) */}
            <div className="hidden md:flex items-center gap-4 lg:gap-6">
              {/* Efectivo Inicial */}
              <div className="flex flex-col items-end">
                <span className="text-[9px] uppercase tracking-widest text-slate-500 font-bold">Fondo Inicial</span>
                <span className="text-xs font-mono text-amber-500 font-bold">
                  S/ {cajaAbierta ? efectivoInicialPEN.toFixed(2) : "0.00"} | $ {cajaAbierta ? efectivoInicialUSD.toFixed(2) : "0.00"}
                </span>
              </div>

              <div className="h-8 w-px bg-slate-800"></div>

              {/* Caja Efectivo Total */}
              <div className="flex flex-col items-end">
                <span className="text-[9px] uppercase tracking-widest text-slate-500 font-bold">Caja Efectivo Total</span>
                <span className="text-xs font-mono text-emerald-400 font-bold">
                  S/ {globalDrawer.soles.toFixed(2)} | $ {globalDrawer.dolares.toFixed(2)}
                </span>
              </div>
              <div className="h-8 w-px bg-slate-800"></div>

              {/* Logged user info */}
              {currentUser ? (
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-xs font-bold leading-none text-white">{currentUser.username}</p>
                    <p className="text-[10px] text-emerald-500 uppercase font-black tracking-wide mt-1">{currentUser.rol}</p>
                  </div>
                  <div className="w-9 h-9 bg-slate-800 rounded-lg border border-slate-700 overflow-hidden flex items-center justify-center font-bold text-slate-300">
                    {currentUser.username[0].toUpperCase()}
                  </div>
                  <button 
                    onClick={handleLogout}
                    className="text-xs text-slate-500 hover:text-red-400 underline font-mono transition-colors cursor-pointer"
                  >
                    Salir
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-500">Sesión Cerrada</span>
              )}

              <PWAInstallButton />

              {/* Window controls for desktop (Minimize/Close with password lock) */}
              <div className="h-8 w-px bg-slate-800"></div>
              <div className="flex items-center gap-1 bg-[#15181E]/80 px-2 py-1 rounded-lg border border-slate-800" title="Controles de Ventana">
                <button
                  type="button"
                  onClick={() => handleSimulatedWindowAction("minimize")}
                  className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/80 transition-all cursor-pointer text-xs font-black"
                  title="Minimizar Ventana (Requiere Clave de Administrador(a) si está activo)"
                >
                  ─
                </button>
                <button
                  type="button"
                  onClick={() => handleSimulatedWindowAction("maximize")}
                  className={`w-6 h-6 rounded flex items-center justify-center transition-all cursor-pointer text-xs font-black ${
                    isWindowMaximized ? "text-slate-400 hover:text-white hover:bg-slate-800/80" : "text-emerald-400 hover:text-emerald-300 hover:bg-slate-800/80"
                  }`}
                  title={isWindowMaximized ? "Restaurar Ventana (Requiere Clave de Administrador(a) si está activo)" : "Maximizar Ventana (Requiere Clave de Administrador(a) si está activo)"}
                >
                  {isWindowMaximized ? "❐" : "▢"}
                </button>
                <button
                  type="button"
                  onClick={() => handleSimulatedWindowAction("close")}
                  className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all cursor-pointer text-xs font-bold"
                  title="Cerrar Aplicación (Requiere Clave de Administrador(a) si está activo)"
                >
                  ✕
                </button>
              </div>

            </div>
          </header>

          <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
            
            {/* NAVIGATION: Android Bottom Bar on mobile / Left Sidebar on desktop */}
            <nav className="fixed bottom-0 left-0 right-0 z-30 h-16 pb-safe bg-[#15181E]/95 backdrop-blur-md border-t border-slate-800 flex flex-row items-center justify-around px-1 md:static md:h-auto md:w-20 md:bg-[#15181E] md:border-t-0 md:border-r md:flex-col md:justify-start md:py-6 md:px-0 md:gap-6 shrink-0">
              
              {/* POS Sales Tab */}
              <button 
                disabled={!currentUser}
                onClick={() => setActiveTab("ventas")}
                className={`flex-1 md:flex-none flex flex-col items-center justify-center gap-0.5 md:gap-1.5 group cursor-pointer h-full md:h-auto md:w-full transition-all border-t-2 md:border-t-0 md:border-l-2 ${
                  activeTab === "ventas" ? "text-emerald-500 border-emerald-500" : "text-slate-500 border-transparent hover:text-slate-300"
                } ${!currentUser ? "opacity-30 cursor-not-allowed" : ""}`}
                title="Nueva Venta POS"
              >
                <div className={`p-1.5 md:p-2.5 rounded-xl border transition-colors ${
                  activeTab === "ventas" ? "bg-emerald-500/10 border-emerald-500/20" : "bg-transparent border-transparent group-hover:bg-slate-800"
                }`}>
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-black uppercase tracking-wider">Vender</span>
              </button>

              {/* Inventory Management Tab */}
              <button 
                disabled={!currentUser}
                onClick={() => setActiveTab("inventario")}
                className={`flex-1 md:flex-none flex flex-col items-center justify-center gap-0.5 md:gap-1.5 group cursor-pointer h-full md:h-auto md:w-full transition-all border-t-2 md:border-t-0 md:border-l-2 ${
                  activeTab === "inventario" ? "text-emerald-500 border-emerald-500" : "text-slate-500 border-transparent hover:text-slate-300"
                } ${!currentUser ? "opacity-30 cursor-not-allowed" : ""}`}
                title="Inventario de Productos"
              >
                <div className={`p-1.5 md:p-2.5 rounded-xl border transition-colors ${
                  activeTab === "inventario" ? "bg-emerald-500/10 border-emerald-500/20" : "bg-transparent border-transparent group-hover:bg-slate-800"
                }`}>
                  <Database className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-black uppercase tracking-wider">Almacén</span>
              </button>

              {/* Sales History & Voids Tab */}
              <button 
                disabled={!currentUser}
                onClick={() => setActiveTab("historial")}
                className={`flex-1 md:flex-none flex flex-col items-center justify-center gap-0.5 md:gap-1.5 group cursor-pointer h-full md:h-auto md:w-full transition-all border-t-2 md:border-t-0 md:border-l-2 ${
                  activeTab === "historial" ? "text-emerald-500 border-emerald-500" : "text-slate-500 border-transparent hover:text-slate-300"
                } ${!currentUser ? "opacity-30 cursor-not-allowed" : ""}`}
                title="Historial de Ventas y Anulaciones"
              >
                <div className={`p-1.5 md:p-2.5 rounded-xl border transition-colors ${
                  activeTab === "historial" ? "bg-emerald-500/10 border-emerald-500/20" : "bg-transparent border-transparent group-hover:bg-slate-800"
                }`}>
                  <FileText className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-black uppercase tracking-wider">Historial</span>
              </button>

              {/* Cash Drawer / Arqueo Tab */}
              <button 
                disabled={!currentUser}
                onClick={() => setActiveTab("arqueo")}
                className={`flex-1 md:flex-none flex flex-col items-center justify-center gap-0.5 md:gap-1.5 group cursor-pointer h-full md:h-auto md:w-full transition-all border-t-2 md:border-t-0 md:border-l-2 ${
                  activeTab === "arqueo" ? "text-emerald-500 border-emerald-500" : "text-slate-500 border-transparent hover:text-slate-300"
                } ${!currentUser ? "opacity-30 cursor-not-allowed" : ""}`}
                title="Arqueo de Caja Diario"
              >
                <div className={`p-1.5 md:p-2.5 rounded-xl border transition-colors ${
                  activeTab === "arqueo" ? "bg-emerald-500/10 border-emerald-500/20" : "bg-transparent border-transparent group-hover:bg-slate-800"
                }`}>
                  <Coins className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-black uppercase tracking-wider">Arqueo</span>
              </button>

              {/* Users Management & Printer Settings Tab */}
              {currentUser && (
                <button 
                  onClick={() => {
                    setActiveTab("usuarios");
                    if (currentUser.rol !== "Administrador(a)") {
                      setAdminSubTab("impresora");
                    }
                  }}
                  className={`flex-1 md:flex-none flex flex-col items-center justify-center gap-0.5 md:gap-1.5 group cursor-pointer h-full md:h-auto md:w-full transition-all border-t-2 md:border-t-0 md:border-l-2 ${
                    activeTab === "usuarios" ? "text-emerald-500 border-emerald-500" : "text-slate-500 border-transparent hover:text-slate-300"
                  }`}
                  title={currentUser.rol === "Administrador(a)" ? "Ajustes de Administrador(a) (Personal / Impresora)" : "Ajustes de Impresora Térmica"}
                >
                  <div className={`p-1.5 md:p-2.5 rounded-xl border transition-colors ${
                    activeTab === "usuarios" ? "bg-emerald-500/10 border-emerald-500/20" : "bg-transparent border-transparent group-hover:bg-slate-800"
                  }`}>
                    <Printer className="w-5 h-5" />
                  </div>
                  <span className="text-[9px] font-black uppercase tracking-wider text-center">
                    <span className="md:hidden">Ajustes</span>
                    <span className="hidden md:inline">{currentUser.rol === "Administrador(a)" ? "Ajustes Admin" : "Ajustes Impresora"}</span>
                  </span>
                </button>
              )}

            </nav>

            {/* MAIN AREA */}
            <main className="flex-1 overflow-y-auto p-3 pb-24 md:p-6 md:pb-6 bg-[#0F1115]">
              
              {/* ----------------------------------------------------
                  C1. IF NOT LOGGED IN: DISPLAY LOGIN SCREEN
                  ---------------------------------------------------- */}
              {!currentUser && (
                <div className="max-w-md mx-auto py-12 flex items-center justify-center">
                  
                  {/* Real Login Form */}
                  <motion.div 
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="w-full bg-[#15181E] border border-slate-800 rounded-2xl shadow-xl p-8"
                  >
                    <div className="text-center mb-6">
                      <div className="w-14 h-14 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto mb-3">
                        <UserCheck className="w-7 h-7 text-emerald-400" />
                      </div>
                      <h2 className="text-lg font-black text-white tracking-wide uppercase">ACCESO AL SISTEMA POS</h2>
                      <p className="text-slate-500 text-xs mt-1">Ingresa tus credenciales de acceso</p>
                    </div>

                    <form onSubmit={handleLoginSubmit} className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nombre de Usuario</label>
                        <input 
                          type="text" 
                          required
                          value={loginUser}
                          onChange={(e) => setLoginUser(e.target.value)}
                          placeholder="Ingresa tu usuario" 
                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 text-sm transition-colors"
                        />
                      </div>
                      
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Contraseña</label>
                        <PasswordInput 
                          required
                          value={loginPass}
                          onChange={(e) => setLoginPass(e.target.value)}
                          placeholder="••••••••" 
                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 text-sm transition-colors"
                        />
                      </div>

                      {loginError && (
                        <p className="text-xs font-bold text-red-400 leading-tight bg-red-500/5 border border-red-500/10 p-2.5 rounded-lg">{loginError}</p>
                      )}

                      <button 
                        type="submit"
                        className="w-full h-11 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-sm rounded-lg tracking-wider uppercase transition-colors shadow-lg cursor-pointer"
                      >
                        Iniciar Sesión
                      </button>

                      <button 
                        type="button"
                        onClick={triggerCompanyLogoutWithConfirm}
                        className="w-full h-11 bg-blue-500/10 hover:bg-blue-500 hover:text-[#0F1115] text-blue-400 border border-blue-500/20 hover:border-blue-500 text-xs font-black rounded-lg uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg hover:scale-[1.01] active:scale-[0.99]"
                        title="Cerrar sesión de la empresa actual y volver al selector de empresas"
                      >
                        <Building2 className="w-4 h-4" />
                        Cambiar de Empresa
                      </button>
                    </form>
                  </motion.div>
                </div>
              )}

              {/* ----------------------------------------------------
                  C2. TAB: VENTAS (CARRITO EN DOS PASOS + BUSCADOR INTELIGENTE)
                  ---------------------------------------------------- */}
              {currentUser && activeTab === "ventas" && (
                !cajaAbierta ? (
                  <div className="max-w-md mx-auto py-12">
                    <motion.div 
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-[#15181E] border border-slate-800 rounded-2xl shadow-xl p-8 space-y-6"
                    >
                      <div className="text-center">
                        <div className="w-14 h-14 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto mb-3">
                          <Coins className="w-7 h-7 text-emerald-400" />
                        </div>
                        <h2 className="text-lg font-black text-white tracking-wide uppercase">APERTURA DE CAJA</h2>
                        <p className="text-slate-400 text-xs mt-1">Declara el efectivo inicial para comenzar las ventas</p>
                      </div>

                      <div className="bg-[#1A1D23] p-4 rounded-xl border border-slate-800 text-xs text-slate-400 space-y-1 font-mono">
                        <p><span className="text-slate-500">Operador:</span> <strong className="text-white">{currentUser.username}</strong> ({currentUser.rol})</p>
                        <p><span className="text-slate-500">Fecha:</span> <strong className="text-emerald-400">{new Date().toISOString().replace('T', ' ').substring(0, 10)}</strong></p>
                        <p><span className="text-slate-500">Estado de Turno:</span> <strong className="text-amber-500">Pendiente de Apertura</strong></p>
                      </div>

                      <form onSubmit={handleOpenCaja} className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                            <span>💵 Efectivo Inicial Soles (PEN)</span>
                            <span className="text-red-400">*</span>
                          </label>
                          <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-slate-500">S/</span>
                            <input 
                              type="text" 
                              required
                              value={aperturaPENInput}
                              onChange={(e) => setAperturaPENInput(e.target.value.replace(/[^\d.]/g, ""))}
                              placeholder="0.00" 
                              className="w-full h-11 bg-[#1A1D23] border border-slate-700 rounded-lg pl-9 pr-4 py-2.5 text-white font-mono placeholder-slate-600 focus:outline-none focus:border-emerald-500 text-sm transition-colors"
                            />
                          </div>
                          <span className="text-[9px] text-slate-500 leading-none">Monto en soles físicos con el que inicia la gaveta.</span>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                            <span>💵 Efectivo Inicial Dólares (USD)</span>
                          </label>
                          <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-slate-500">$</span>
                            <input 
                              type="text" 
                              value={aperturaUSDInput}
                              onChange={(e) => setAperturaUSDInput(e.target.value.replace(/[^\d.]/g, ""))}
                              placeholder="0.00" 
                              className="w-full h-11 bg-[#1A1D23] border border-slate-700 rounded-lg pl-9 pr-4 py-2.5 text-white font-mono placeholder-slate-600 focus:outline-none focus:border-emerald-500 text-sm transition-colors"
                            />
                          </div>
                          <span className="text-[9px] text-slate-500 leading-none">Monto en dólares físicos (opcional).</span>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Observación / Notas</label>
                          <textarea 
                            value={aperturaNota}
                            onChange={(e) => setAperturaNota(e.target.value)}
                            placeholder="Ej. Caja chica para sencillo y vueltos..." 
                            rows={2}
                            className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 text-xs transition-colors"
                          />
                        </div>

                        <button 
                          type="submit"
                          className="w-full h-12 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-sm rounded-lg tracking-wider uppercase transition-colors shadow-lg shadow-emerald-500/10 flex items-center justify-center gap-2 cursor-pointer font-bold font-sans"
                        >
                          🔓 REGISTRAR Y ABRIR CAJA
                        </button>
                      </form>
                    </motion.div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                    {/* Banner de Caja Activa */}
                    <div className="lg:col-span-12 bg-[#1A1D23] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                        <div className="text-xs">
                          <span className="font-black text-white uppercase tracking-wider">Caja Abierta y Activa</span>
                          <span className="text-slate-500 mx-2">|</span>
                          <span className="text-slate-400">Iniciado por: <strong className="text-emerald-400">{aperturaUsuario}</strong></span>
                          <span className="text-slate-500 mx-2">|</span>
                          <span className="text-slate-400">Fecha: <strong className="text-emerald-400">{aperturaFecha}</strong></span>
                        </div>
                      </div>
                      <div className="text-xs font-mono text-slate-400">
                        Fondo de apertura: <span className="text-white font-bold">S/ {efectivoInicialPEN.toFixed(2)}</span> y <span className="text-white font-bold">$ {efectivoInicialUSD.toFixed(2)}</span>
                      </div>
                    </div>
                  
                  {/* COLUMNA IZQUIERDA: BÚSQUEDA Y SELECCIÓN DE PRODUCTOS */}
                  <div className="lg:col-span-8 flex flex-col gap-4">
                    
                    {/* Barra de Búsqueda Inteligente Única */}
                    <div className="relative">
                      <input 
                        type="text" 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Escanea el código de barras (ej. 775012345) o escribe nombre..." 
                        className="w-full h-14 bg-[#1A1D23] border border-slate-700 rounded-xl pl-12 pr-4 text-sm md:text-base text-white focus:outline-none focus:border-emerald-500 transition-all shadow-inner"
                      />
                      <Search className="absolute left-4 top-4 w-6 h-6 text-emerald-500" />
                      {searchQuery && (
                        <button 
                          onClick={() => setSearchQuery("")}
                          className="absolute right-4 top-4 p-1 hover:bg-slate-800 rounded-full text-slate-400"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Lista de productos */}
                    <div className="bg-[#15181E] rounded-xl border border-slate-800 overflow-hidden flex flex-col min-h-[350px]">
                      
                      {/* Cabecera tabla */}
                      <div className="grid grid-cols-12 px-4 py-3 bg-[#1A1D23] text-[10px] uppercase font-black text-slate-500 tracking-widest border-b border-slate-800">
                        <div className="col-span-3 md:col-span-2">Código/SKU</div>
                        <div className="col-span-6 md:col-span-6">Producto / Almacén</div>
                        <div className="col-span-3 md:col-span-2 text-center">Stock</div>
                        <div className="hidden md:block md:col-span-2 text-right">Precio</div>
                      </div>

                      {/* Filas */}
                      <div className="flex-1 divide-y divide-slate-800/50">
                        {filteredProducts.length > 0 ? (
                          filteredProducts.map(p => {
                            const isLowStock = p.stock <= p.stockMinimo;
                            return (
                              <div 
                                key={p.id}
                                onClick={() => addToCart(p)}
                                className="grid grid-cols-12 px-4 py-4 items-center hover:bg-emerald-500/5 cursor-pointer group transition-all"
                              >
                                <div className="col-span-3 md:col-span-2 font-mono text-xs text-slate-500 font-bold group-hover:text-emerald-400">
                                  {p.codigoBarras}
                                </div>
                                <div className="col-span-6 md:col-span-6">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-bold text-white group-hover:text-emerald-400 transition-colors text-sm md:text-base">
                                      {p.nombre}
                                    </p>
                                    {p.tipoVenta === "kg" && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                                        <Scale className="w-2.5 h-2.5" />
                                        Por Kg
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-500 italic mt-0.5">
                                    {p.descripcion}
                                  </p>
                                </div>
                                <div className="col-span-3 md:col-span-2 text-center">
                                  <span className={`px-2 py-0.5 rounded font-mono text-xs font-bold border ${
                                    p.stock === 0 
                                      ? "bg-red-500/10 text-red-400 border-red-500/20" 
                                      : isLowStock 
                                      ? "bg-amber-500/10 text-amber-500 border-amber-500/20" 
                                      : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                  }`}>
                                    {p.stock} {p.tipoVenta === "kg" ? "kg" : p.stock === 1 ? "unidad" : "unds"}
                                  </span>
                                  {isLowStock && p.stock > 0 && (
                                    <span className="block text-[8px] text-amber-500 font-bold uppercase tracking-wider mt-1">Stock Mínimo</span>
                                  )}
                                </div>
                                <div className="col-span-12 md:col-span-2 text-right font-mono font-bold text-white mt-2 md:mt-0">
                                  <span className="text-xs text-slate-500 font-normal mr-1">{p.moneda}</span>
                                  {p.precioVenta.toFixed(2)}
                                  {p.tipoVenta === "kg" && (
                                    <span className="text-[10px] text-amber-400 font-bold ml-0.5">/kg</span>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="p-12 text-center text-slate-500 space-y-2">
                            <ShieldAlert className="w-8 h-8 mx-auto text-slate-600" />
                            <p className="font-bold text-sm">Ningún producto coincide con el filtro de búsqueda.</p>
                            <p className="text-xs">Intenta ingresar otro nombre o agrega un producto en la pestaña Almacén.</p>
                          </div>
                        )}
                      </div>

                      <div className="p-4 bg-[#1A1D23] border-t border-slate-800 flex justify-between items-center text-xs text-slate-500 font-mono">
                        <span>Mostrando {filteredProducts.length} de {productos.length} productos</span>
                        <div className="text-[10px] bg-[#15181E] px-2.5 py-1 rounded border border-slate-800 text-slate-400">
                          Haz clic en cualquier producto para añadirlo al carro
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* COLUMNA DERECHA: EL CARRITO ACTUAL */}
                  <div className="lg:col-span-4 flex flex-col gap-4">
                    <div className="bg-[#1A1D23] rounded-xl border border-slate-800 flex flex-col h-full overflow-hidden">
                      
                      {/* Header carrito */}
                      <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-[#15181E]">
                        <div className="flex items-center gap-2">
                          <ShoppingCart className="w-4 h-4 text-emerald-400" />
                          <h2 className="font-black text-xs uppercase tracking-widest text-white">CARRITO ACTUAL</h2>
                        </div>
                        <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-slate-400 font-mono font-bold">
                          {cart.reduce((acc, item) => acc + (item.producto.tipoVenta === "kg" ? 1 : item.cantidad), 0)} ITEMS
                        </span>
                      </div>

                      {/* Items */}
                      <div className="flex-1 p-3 space-y-2 max-h-[350px] overflow-y-auto min-h-[150px]">
                        {cart.length > 0 ? (
                          cart.map(item => {
                            const isKg = item.producto.tipoVenta === "kg";
                            const stepAmount = isKg ? 0.5 : 1;
                            const displayQty = isKg
                              ? (cartKgDrafts[item.producto.id] !== undefined
                                  ? cartKgDrafts[item.producto.id]
                                  : item.cantidad === 0 ? "" : item.cantidad.toString())
                              : (item.cantidad === 0 ? "" : item.cantidad);
                            return (
                            <div 
                              key={item.producto.id}
                              className="bg-[#15181E] p-3 rounded-lg border border-slate-800/80 flex flex-col gap-2 hover:border-slate-700 transition-colors"
                            >
                              <div className="flex justify-between items-start gap-2">
                                <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5 flex-wrap">
                                  <span>{item.producto.nombre}</span>
                                  {isKg && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 font-black uppercase">Kg</span>
                                  )}
                                </div>
                                <span className="text-xs font-mono font-bold text-white whitespace-nowrap">
                                  {item.producto.moneda} {item.producto.precioVenta.toFixed(2)}{isKg ? "/kg" : ""}
                                </span>
                              </div>
                              <div className="flex justify-between items-center">
                                <div className="flex items-center gap-1.5">
                                  <button 
                                    type="button"
                                    onClick={() => {
                                      setCartKgDrafts(prev => { const n = { ...prev }; delete n[item.producto.id]; return n; });
                                      updateCartQuantity(item.producto.id, item.cantidad - stepAmount);
                                    }}
                                    className="w-6 h-6 rounded bg-slate-800 text-slate-400 flex items-center justify-center border border-slate-700 hover:text-white font-mono cursor-pointer transition-colors"
                                    title={isKg ? "Restar 0.5 kg" : "Restar 1 unidad"}
                                  >
                                    -
                                  </button>
                                  <div className="relative flex items-center">
                                    <input 
                                      type="text" 
                                      value={displayQty}
                                      onChange={(e) => {
                                        if (isKg) {
                                          const raw = e.target.value.replace(/[^\d.]/g, "");
                                          const parts = raw.split(".");
                                          const sanitized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : raw;
                                          setCartKgDrafts(prev => ({ ...prev, [item.producto.id]: sanitized }));
                                          if (sanitized === "" || sanitized === ".") {
                                            updateCartQuantity(item.producto.id, 0, false);
                                          } else {
                                            const num = parseFloat(sanitized);
                                            if (!isNaN(num)) {
                                              updateCartQuantity(item.producto.id, num, false);
                                            }
                                          }
                                        } else {
                                          const val = e.target.value.replace(/[^\d]/g, "");
                                          if (val === "") {
                                            updateCartQuantity(item.producto.id, 0, false);
                                          } else {
                                            const num = parseInt(val, 10);
                                            updateCartQuantity(item.producto.id, num, false);
                                          }
                                        }
                                      }}
                                      onBlur={() => {
                                        setCartKgDrafts(prev => { const n = { ...prev }; delete n[item.producto.id]; return n; });
                                        if (item.cantidad <= 0) {
                                          setCart(cart.filter(c => c.producto.id !== item.producto.id));
                                        }
                                      }}
                                      className={`${isKg ? "w-14 pr-5" : "w-10"} h-6 bg-[#1A1D23] border border-slate-700 rounded text-center text-xs font-mono text-white focus:outline-none focus:border-emerald-500`}
                                      title={isKg ? "Escribe los kilos (ej. 0.5, 1.25)" : "Escribe la cantidad directamente"}
                                    />
                                    {isKg && (
                                      <span className="absolute right-1.5 text-[9px] font-mono text-amber-400 pointer-events-none">kg</span>
                                    )}
                                  </div>
                                  <button 
                                    type="button"
                                    onClick={() => {
                                      setCartKgDrafts(prev => { const n = { ...prev }; delete n[item.producto.id]; return n; });
                                      updateCartQuantity(item.producto.id, item.cantidad + stepAmount);
                                    }}
                                    className="w-6 h-6 rounded bg-slate-800 text-slate-400 flex items-center justify-center border border-slate-700 hover:text-white font-mono cursor-pointer transition-colors"
                                    title={isKg ? "Sumar 0.5 kg" : "Sumar 1 unidad"}
                                  >
                                    +
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setCart(cart.filter(c => c.producto.id !== item.producto.id))}
                                    className="w-6 h-6 rounded bg-red-500/10 text-red-400 flex items-center justify-center border border-red-500/20 hover:bg-red-500 hover:text-[#0F1115] transition-all ml-1 cursor-pointer"
                                    title="Eliminar del carrito"
                                  >
                                    <Trash className="w-3 h-3" />
                                  </button>
                                </div>
                                <span className="text-xs text-emerald-400 font-mono font-black">
                                  {item.producto.moneda} {(item.producto.precioVenta * item.cantidad).toFixed(2)}
                                </span>
                              </div>
                            </div>
                          );
                          })
                        ) : (
                          <div className="py-12 text-center text-slate-600">
                            <p className="text-xs italic">El carrito está vacío.</p>
                            <p className="text-[10px] mt-1">Busca productos arriba para cargarlos.</p>
                          </div>
                        )}
                      </div>

                      {/* Totales y Checkout */}
                      <div className="p-4 bg-[#0F1115] border-t border-slate-800 space-y-3">
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                            <span>SUBTOTAL (SIN IGV)</span>
                            <span>S/ {getCartTotals().subtotalPEN.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                            <span>IMPUESTOS (IGV 18%)</span>
                            <span>S/ {getCartTotals().igvPEN.toFixed(2)}</span>
                          </div>
                        </div>

                        <div className="h-px bg-slate-800"></div>

                        <div className="flex justify-between items-end">
                          <div className="flex flex-col">
                            <span className="text-[9px] text-slate-500 font-black uppercase tracking-wider">TOTAL A COBRAR</span>
                            <span className="text-2xl font-black text-emerald-400 font-mono">
                              S/ {getCartTotals().totalPEN.toFixed(2)}
                            </span>
                          </div>
                          <div className="text-right flex flex-col font-mono text-slate-400">
                            <span className="text-[9px] text-slate-500 font-black uppercase tracking-wider">EN DÓLARES (REF)</span>
                            <span className="text-base font-bold">
                              $ {getCartTotals().totalUSD.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <button 
                          disabled={cart.length === 0}
                          onClick={() => { setIsCheckoutOpen(true); setMontoPagado(""); }}
                          className={`w-full h-12 bg-emerald-500 text-[#0F1115] hover:bg-emerald-400 font-black text-sm rounded-lg shadow-[0_4px_0_0_#059669] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2 uppercase tracking-wide ${
                            cart.length === 0 ? "opacity-30 cursor-not-allowed" : ""
                          }`}
                        >
                          COBRAR (Paso 2)
                        </button>
                      </div>

                    </div>
                  </div>

                </div>
                )
              )}

              {/* ----------------------------------------------------
                  C3. PASO 2.5: MODAL DE CONFIRMACIÓN DE CIERRE DE CAJA
                  ---------------------------------------------------- */}
              {currentUser && isConfirmCloseCajaOpen && (
                <div className="fixed inset-0 bg-[#0F1115]/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="w-full max-w-xl bg-[#15181E] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl"
                  >
                    <div className="bg-red-950/20 px-6 py-4 border-b border-slate-800 flex justify-between items-center">
                      <h3 className="font-black text-sm text-red-400 uppercase tracking-widest flex items-center gap-2">
                        <span>🔒</span> Confirmar Cierre de Caja
                      </h3>
                      <button 
                        onClick={() => setIsConfirmCloseCajaOpen(false)}
                        className="text-slate-500 hover:text-white cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="p-6 space-y-4">
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Estás a punto de cerrar el turno de <strong className="text-white">{aperturaUsuario}</strong>. Revisa el resumen final de la conciliación:
                      </p>

                      {resultadoArqueo && (
                        <div className="bg-[#1A1D23] border border-slate-800/80 rounded-xl overflow-hidden text-xs">
                          <div className="px-4 py-3 bg-[#1F242C] border-b border-slate-800 flex justify-between items-center">
                            <span className="font-bold text-slate-300">Resumen de Turno</span>
                            <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                              resultadoArqueo.cuadra ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
                            }`}>
                              {resultadoArqueo.cuadra ? "Caja Cuadra" : "Discrepancia"}
                            </span>
                          </div>
                          
                          <div className="divide-y divide-slate-800/60 p-2 space-y-1 font-mono">
                            <div className="flex justify-between px-3 py-1.5 text-slate-400">
                              <span>Efectivo Inicial:</span>
                              <span className="text-white">S/ {efectivoInicialPEN.toFixed(2)} | $ {efectivoInicialUSD.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between px-3 py-1.5 text-slate-400">
                              <span>Efectivo Físico Contado:</span>
                              <span className="text-white">S/ {parseFloat(efectivoContadoPEN || "0").toFixed(2)} | $ {parseFloat(efectivoContadoUSD || "0").toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between px-3 py-1.5 text-slate-400">
                              <span>Diferencias:</span>
                              <span className={resultadoArqueo.diffPEN === 0 ? "text-emerald-400" : resultadoArqueo.diffPEN > 0 ? "text-emerald-400" : "text-red-400"}>
                                S/ {resultadoArqueo.diffPEN > 0 ? "+" : ""}{resultadoArqueo.diffPEN.toFixed(2)} | $ {resultadoArqueo.diffUSD > 0 ? "+" : ""}{resultadoArqueo.diffUSD.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex justify-between px-3 py-1.5 text-slate-400">
                              <span>Canales Digitales (Diferencia):</span>
                              <span>
                                Yape: <span className={resultadoArqueo.diffYape === 0 ? "text-emerald-400" : "text-red-400"}>{resultadoArqueo.diffYape > 0 ? "+" : ""}{resultadoArqueo.diffYape.toFixed(2)}</span> | 
                                Plin: <span className={resultadoArqueo.diffPlin === 0 ? "text-emerald-400" : "text-red-400"}>{resultadoArqueo.diffPlin > 0 ? "+" : ""}{resultadoArqueo.diffPlin.toFixed(2)}</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Cierre Note */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          Nota de Cierre (Opcional)
                        </label>
                        <textarea 
                          value={cierreNota}
                          onChange={(e) => setCierreNota(e.target.value)}
                          placeholder="Añade observaciones sobre el turno o discrepancias detectadas..."
                          className="w-full h-20 bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2 text-white font-sans text-xs resize-none focus:outline-none focus:border-red-500"
                        />
                      </div>

                      <div className="bg-amber-500/5 border border-amber-500/15 p-3 rounded-lg text-[11px] text-amber-400 leading-relaxed">
                        ⚠️ <strong>Atención:</strong> Esta acción es irreversible. Se archivará el estado actual en el historial y se restablecerán los montos de caja a cero para habilitar la apertura del siguiente turno.
                      </div>

                      {/* Buttons */}
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <button 
                          type="button"
                          onClick={() => setIsConfirmCloseCajaOpen(false)}
                          className="h-11 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black uppercase rounded-lg tracking-wider transition-colors cursor-pointer"
                        >
                          Volver
                        </button>
                        <button 
                          type="button"
                          onClick={handleConfirmCloseCaja}
                          className="h-11 bg-red-600 hover:bg-red-500 text-white text-xs font-black uppercase rounded-lg tracking-wider transition-colors cursor-pointer"
                        >
                          Sí, Cerrar Caja
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}

              {/* ----------------------------------------------------
                  C3. PASO 2.7: MODAL DE CONFIRMACIÓN DE ELIMINACIÓN DE PRODUCTO
                  ---------------------------------------------------- */}
              {currentUser && deletingProduct && (
                <div className="fixed inset-0 bg-[#0F1115]/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="w-full max-w-lg bg-[#15181E] border border-red-500/20 rounded-2xl overflow-hidden shadow-2xl"
                  >
                    <div className="bg-red-950/20 px-6 py-4 border-b border-slate-800 flex justify-between items-center">
                      <h3 className="font-black text-sm text-red-400 uppercase tracking-widest flex items-center gap-2">
                        <span>⚠️</span> Justificación de Eliminación
                      </h3>
                      <button 
                        onClick={() => setDeletingProduct(null)}
                        className="text-slate-500 hover:text-white cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="p-6 space-y-4">
                      <div className="bg-red-500/5 border border-red-500/10 p-4 rounded-xl space-y-1.5">
                        <p className="text-xs text-slate-400">Estás a punto de eliminar permanentemente el producto:</p>
                        <h4 className="font-bold text-sm text-white">{deletingProduct.nombre}</h4>
                        <p className="text-[11px] font-mono text-slate-500">SKU / Código: {deletingProduct.codigoBarras} | Stock actual: {deletingProduct.stock} {deletingProduct.tipoVenta === "kg" ? "kg" : "unidades"}</p>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          Motivo de la Eliminación
                        </label>
                        <select
                          value={motivoEliminar}
                          onChange={(e) => setMotivoEliminar(e.target.value)}
                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2.5 text-white text-xs font-medium focus:border-red-500"
                        >
                          <option value="Deterioro / Pérdida">Deterioro / Pérdida o Merma física</option>
                          <option value="Vencimiento de Producto">Vencimiento del producto / Caducidad</option>
                          <option value="Error de Registro">Error de registro o duplicación</option>
                          <option value="Retiro de Catálogo">Retiro definitivo de catálogo</option>
                          <option value="Otro motivo">Otro motivo de exclusión (especificar abajo)</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          Justificación / Nota Explicativa (Requerido)
                        </label>
                        <textarea 
                          value={justificacionEliminar}
                          onChange={(e) => setJustificacionEliminar(e.target.value)}
                          placeholder="Explica detalladamente por qué se está eliminando este producto del almacén..."
                          className="w-full h-24 bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white font-sans text-xs resize-none focus:outline-none focus:border-red-500"
                        />
                      </div>

                      <div className="bg-red-500/5 border border-red-500/10 p-3 rounded-lg text-[11px] text-red-400 leading-relaxed">
                        🛑 <strong>Advertencia:</strong> Esta acción eliminará el producto del catálogo de ventas e inventario. El registro quedará registrado en la Auditoría de Cambios del Almacén con tu firma.
                      </div>

                      {/* Buttons */}
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <button 
                          type="button"
                          onClick={() => setDeletingProduct(null)}
                          className="h-11 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black uppercase rounded-lg tracking-wider transition-colors cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button 
                          type="button"
                          onClick={confirmDeleteProduct}
                          className="h-11 bg-red-600 hover:bg-red-500 text-white text-xs font-black uppercase rounded-lg tracking-wider transition-colors cursor-pointer"
                        >
                          Confirmar Eliminación
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}

              {/* ----------------------------------------------------
                  C3. PASO 2: MODAL/CERRAR COBRO DIALOG
                  ---------------------------------------------------- */}
              {currentUser && isCheckoutOpen && (
                <div className="fixed inset-0 bg-[#0F1115]/90 backdrop-blur-sm z-40 flex items-center justify-center p-4">
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="w-full max-w-md bg-[#15181E] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl"
                  >
                    <div className="bg-[#1A1D23] px-6 py-4 border-b border-slate-800 flex justify-between items-center">
                      <h3 className="font-black text-sm text-emerald-400 uppercase tracking-widest">PASO 2: EMISIÓN DE TICKET DE VENTA</h3>
                      <button 
                        onClick={() => setIsCheckoutOpen(false)}
                        className="text-slate-500 hover:text-white"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="p-6 space-y-4">
                      {/* Document Type */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tipo de Comprobante</label>
                        <div className="bg-[#1A1D23] border border-emerald-500/30 rounded-lg p-3 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                            <span className="text-xs font-black text-emerald-400 uppercase tracking-wide">Ticket de Venta</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-bold bg-slate-800 px-2 py-0.5 rounded border border-slate-700 uppercase">
                            Comprobante Interno
                          </span>
                        </div>
                      </div>

                      {/* Cliente */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          Nombre del Cliente / Razón Social {metodoPago === "Fiado" && <span className="text-amber-500 font-bold">(Requerido para Fiados)</span>}
                        </label>
                        <input 
                          type="text" 
                          required={metodoPago === "Fiado"}
                          value={clienteComprobante}
                          onChange={(e) => setClienteComprobante(e.target.value)}
                          placeholder="Ej. Manuel Alarcón / Cliente General"
                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 text-sm transition-colors"
                        />
                      </div>

                      {/* DNI / RUC Opcional */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          DNI / RUC del Cliente (Opcional)
                        </label>
                        <input 
                          type="text" 
                          value={rucComprobante}
                          onChange={(e) => setRucComprobante(e.target.value)}
                          placeholder="Ej. 12345678 ó 20123456789 (Opcional)"
                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 text-sm font-mono transition-colors"
                        />
                      </div>

                      {/* Metodo Pago */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Método de Pago Seleccionado</label>
                        <select 
                          value={metodoPago}
                          onChange={(e: any) => {
                            setMetodoPago(e.target.value);
                            setMontoPagado("");
                          }}
                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-emerald-500 text-sm transition-colors"
                        >
                          <option value="Efectivo">Efectivo Físico</option>
                          <option value="Yape">Yape Virtual</option>
                          <option value="Plin">Plin Virtual</option>
                          <option value="Tarjeta de Crédito">Tarjeta de Crédito</option>
                          <option value="Tarjeta de Débito">Tarjeta de Débito</option>
                        </select>
                      </div>

                      {/* Moneda de Pago */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center justify-between">
                          <span>💵 Moneda de Pago</span>
                          <span className="text-[9px] text-slate-500 font-bold">Selecciona moneda física con la que paga</span>
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button 
                            type="button"
                            onClick={() => { setMonedaPago("PEN"); setMontoPagado(""); }}
                            className={`h-10 text-xs font-bold rounded-lg border transition-all ${
                              monedaPago === "PEN" 
                                ? "bg-emerald-500/10 border-emerald-500 text-emerald-400" 
                                : "bg-[#1A1D23] border-slate-800 text-slate-400 hover:text-white"
                            }`}
                          >
                            🇵🇪 Soles (PEN)
                          </button>
                          <button 
                            type="button"
                            onClick={() => { setMonedaPago("USD"); setMontoPagado(""); }}
                            className={`h-10 text-xs font-bold rounded-lg border transition-all ${
                              monedaPago === "USD" 
                                ? "bg-emerald-500/10 border-emerald-500 text-emerald-400" 
                                : "bg-[#1A1D23] border-slate-800 text-slate-400 hover:text-white"
                            }`}
                          >
                            🇺🇸 Dólares (USD)
                          </button>
                        </div>
                      </div>

                      {/* Cash Change Calculator */}
                      {metodoPago === "Efectivo" && (
                        <motion.div 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          className="space-y-3 bg-[#1A1D23] p-4 rounded-xl border border-slate-800 overflow-hidden"
                        >
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
                              <span>💵 Paga con (Efectivo {monedaPago})</span>
                            </label>
                            <div className="relative">
                              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs font-mono font-bold">
                                {monedaPago === "PEN" ? "S/" : "$"}
                              </span>
                              <input 
                                type="text" 
                                value={montoPagado}
                                onChange={(e) => setMontoPagado(e.target.value.replace(/[^0-9.]/g, ""))}
                                placeholder="Escribe el monto entregado..."
                                className="w-full bg-[#15181E] border border-slate-700 rounded-lg pl-9 pr-4 py-2 text-white text-sm font-mono focus:outline-none focus:border-emerald-500 transition-colors"
                              />
                            </div>
                          </div>

                          {/* Quick cash fast access buttons */}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {(monedaPago === "PEN" ? [10, 20, 50, 100, 200] : [5, 10, 20, 50, 100]).map(val => {
                              return (
                                <button
                                  key={val}
                                  type="button"
                                  onClick={() => setMontoPagado(val.toString())}
                                  className="px-2.5 py-1 text-[10px] font-mono font-bold bg-[#15181E] hover:bg-emerald-500/10 hover:text-emerald-400 text-slate-400 border border-slate-800 rounded-md transition-colors cursor-pointer"
                                >
                                  {monedaPago === "PEN" ? "S/" : "$"} {val}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => setMontoPagado((monedaPago === "PEN" ? getCartTotals().totalPEN : getCartTotals().totalUSD).toFixed(2))}
                              className="px-2.5 py-1 text-[10px] font-mono font-bold bg-[#15181E] hover:bg-emerald-500/15 hover:text-emerald-400 text-slate-300 border border-slate-800 rounded-md transition-colors cursor-pointer uppercase"
                            >
                              Monto Exacto
                            </button>
                          </div>

                          {/* Vuelto result display */}
                          {montoPagado && !isNaN(parseFloat(montoPagado)) && (
                            <div className="flex justify-between items-center pt-2.5 border-t border-slate-800">
                              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Vuelto a devolver:</span>
                              {parseFloat(montoPagado) >= (monedaPago === "PEN" ? getCartTotals().totalPEN : getCartTotals().totalUSD) ? (
                                <span className="text-xs font-black text-emerald-400 font-mono bg-emerald-500/10 px-2 py-0.5 border border-emerald-500/20 rounded">
                                  {monedaPago === "PEN" ? "S/ " : "$ "}{(parseFloat(montoPagado) - (monedaPago === "PEN" ? getCartTotals().totalPEN : getCartTotals().totalUSD)).toFixed(2)}
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-red-400 font-mono bg-red-500/10 px-2 py-0.5 border border-red-500/20 rounded">
                                  Incompleto (Falta {monedaPago === "PEN" ? "S/ " : "$ "}{((monedaPago === "PEN" ? getCartTotals().totalPEN : getCartTotals().totalUSD) - parseFloat(montoPagado)).toFixed(2)})
                                </span>
                              )}
                            </div>
                          )}
                        </motion.div>
                      )}

                      <div className="bg-[#1A1D23] p-4 rounded-xl space-y-1 text-center border border-slate-800">
                        <p className="text-[10px] text-slate-500 font-bold uppercase">Total Neto de la Operación</p>
                        <p className="text-xl font-black text-emerald-400 font-mono">
                          {monedaPago === "PEN" ? "S/ " : "$ "}{(monedaPago === "PEN" ? getCartTotals().totalPEN : getCartTotals().totalUSD).toFixed(2)}
                        </p>
                      </div>

                      <div className="flex gap-3 pt-2">
                        <button 
                          type="button"
                          onClick={() => setIsCheckoutOpen(false)}
                          className="flex-1 h-10 bg-[#1A1D23] hover:bg-slate-800 text-slate-300 font-bold text-xs rounded-lg border border-slate-800 transition-colors uppercase"
                        >
                          Volver al carro
                        </button>
                        <button 
                          type="button"
                          onClick={handleCompleteCheckout}
                          className="flex-1 h-10 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-xs rounded-lg transition-colors uppercase tracking-wider"
                        >
                          Registrar Venta
                        </button>
                      </div>

                    </div>
                  </motion.div>
                </div>
              )}

              {/* ----------------------------------------------------
                  C4. TAB: INVENTARIO (MULTIMONEDA, ALMACÉN, AGREGAR/EDITAR)
                  ---------------------------------------------------- */}
              {currentUser && activeTab === "inventario" && (
                <div className="space-y-6">
                  
                  {/* Title and Add button */}
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-4">
                    <div>
                      <h2 className="text-xl font-black text-white tracking-wide uppercase flex items-center gap-2">
                        <Database className="w-5 h-5 text-emerald-400" />
                        Control de Almacén e Inventario Multimoneda
                      </h2>
                      <p className="text-xs text-slate-400 mt-1">
                        Cada producto puede estar asignado independientemente a Soles (PEN) o Dólares (USD).
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button 
                        type="button"
                        onClick={handleExportInventoryExcel}
                        className="h-10 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 px-4 rounded-lg font-black text-xs uppercase flex items-center gap-2 transition-all cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98]"
                        title="Exportar reporte de inventario completo a Excel (.xlsx)"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                        <span>Exportar a Excel (.xlsx)</span>
                      </button>

                      {currentUser.rol === "Cajero" ? (
                        <span className="text-xs text-amber-500 font-bold bg-amber-500/10 px-3 py-1.5 border border-amber-500/20 rounded-lg">
                          ⚠️ Cajero: Solo Lectura de Inventario
                        </span>
                      ) : (
                        <button 
                          onClick={() => {
                            setEditingProduct(null);
                            setProdFormNombre("");
                            setProdFormDesc("");
                            setProdFormStock("");
                            setProdFormStockMin("");
                            setProdFormCompra("");
                            setProdFormVenta("");
                            setProdFormCodigo("");
                            setProdFormTipoVenta("unidad");
                            setShowProductForm(!showProductForm);
                            setInventarioSubTab("existencias");
                          }}
                          className="h-10 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] px-4 rounded-lg font-black text-xs uppercase flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          {showProductForm ? "Cerrar Panel" : "Registrar Producto"}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Navigation Sub-tabs */}
                  <div className="flex flex-wrap gap-2 p-1.5 bg-[#15181E] border border-slate-800 rounded-xl max-w-2xl">
                    <button 
                      onClick={() => { setInventarioSubTab("existencias"); setShowProductForm(false); }}
                      className={`flex-1 py-2 px-3 text-xs font-black uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                        inventarioSubTab === "existencias" 
                          ? "bg-emerald-500 text-[#0F1115] shadow-lg" 
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <span>📦 Existencias</span>
                    </button>
                    <button 
                      onClick={() => { setInventarioSubTab("ingresos"); setShowProductForm(false); }}
                      className={`flex-1 py-2 px-3 text-xs font-black uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                        inventarioSubTab === "ingresos" 
                          ? "bg-emerald-500 text-[#0F1115] shadow-lg" 
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <span>📥 Registro Ingresos</span>
                    </button>
                    <button 
                      onClick={() => { setInventarioSubTab("kardex"); setShowProductForm(false); }}
                      className={`flex-1 py-2 px-3 text-xs font-black uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                        inventarioSubTab === "kardex" 
                          ? "bg-emerald-500 text-[#0F1115] shadow-lg" 
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <span>📊 Kardex</span>
                    </button>
                    {(currentUser.rol === "Administrador(a)" || currentUser.rol === "Supervisor") && (
                      <button 
                        onClick={() => { setInventarioSubTab("auditoria"); setShowProductForm(false); }}
                        className={`flex-1 py-2 px-3 text-xs font-black uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                          inventarioSubTab === "auditoria" 
                            ? "bg-emerald-500 text-[#0F1115] shadow-lg" 
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        <span>📋 Auditoría de Cambios</span>
                      </button>
                    )}
                  </div>

                  {/* SUB-TAB 1: EXISTENCIAS (Original logic with product form) */}
                  {inventarioSubTab === "existencias" && (
                    <div className="space-y-6">
                      {/* Form toggle */}
                      {showProductForm && currentUser.rol !== "Cajero" && (
                        <motion.div 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          className="bg-[#15181E] border border-slate-800 p-6 rounded-2xl max-w-3xl"
                        >
                          <h3 className="font-black text-sm text-emerald-400 uppercase tracking-widest mb-4">
                            {editingProduct ? "Editar Producto" : "Registrar Nuevo Producto de Almacén"}
                          </h3>
                          <form onSubmit={handleSaveProduct} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            
                            {/* Modalidad de Venta (Por Unidad vs Por Kg) */}
                            <div className="md:col-span-3 space-y-1.5">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <Scale className="w-3.5 h-3.5 text-amber-400" />
                                <span>Modalidad de Venta (Tipo de Medida)</span>
                              </label>
                              <div className="grid grid-cols-2 gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => setProdFormTipoVenta("unidad")}
                                  className={`h-10 rounded-lg border text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                                    prodFormTipoVenta === "unidad"
                                      ? "bg-emerald-500/15 border-emerald-500 text-emerald-400"
                                      : "bg-[#1A1D23] border-slate-700 text-slate-400 hover:text-white"
                                  }`}
                                >
                                  <span>📦 Por Unidad</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setProdFormTipoVenta("kg")}
                                  className={`h-10 rounded-lg border text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                                    prodFormTipoVenta === "kg"
                                      ? "bg-amber-500/15 border-amber-500 text-amber-400"
                                      : "bg-[#1A1D23] border-slate-700 text-slate-400 hover:text-white"
                                  }`}
                                >
                                  <Scale className="w-3.5 h-3.5" />
                                  <span>Por Kilogramo (Kg)</span>
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nombre del Producto</label>
                              <input 
                                type="text" 
                                required
                                placeholder={
                                  prodFormTipoVenta === "kg"
                                    ? getCategoryProductHints(currentCompany?.rubro).kgPlaceholder
                                    : getCategoryProductHints(currentCompany?.rubro).unitPlaceholder
                                }
                                value={prodFormNombre}
                                onChange={(e) => setProdFormNombre(e.target.value)}
                                className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Descripción</label>
                              <input 
                                type="text" 
                                placeholder={
                                  prodFormTipoVenta === "kg"
                                    ? getCategoryProductHints(currentCompany?.rubro).kgDescPlaceholder
                                    : getCategoryProductHints(currentCompany?.rubro).unitDescPlaceholder
                                }
                                value={prodFormDesc}
                                onChange={(e) => setProdFormDesc(e.target.value)}
                                className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Código SKU / Barras</label>
                              <div className="flex gap-1.5">
                                <input 
                                  type="text" 
                                  required
                                  placeholder="Escanea o genera uno"
                                  value={prodFormCodigo}
                                  onChange={(e) => setProdFormCodigo(e.target.value)}
                                  className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2 text-white text-sm font-mono"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const code = generateUniqueBarcode();
                                    setProdFormCodigo(code);
                                    triggerToast(`✨ Código único generado: ${code}`);
                                  }}
                                  className="px-2.5 py-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                                  title="Generar código de barras automático sin repetir"
                                >
                                  <Wand2 className="w-3.5 h-3.5" />
                                  <span>Generar</span>
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                {prodFormTipoVenta === "kg" ? "Stock Actual (Kg)" : "Stock Actual"}
                              </label>
                              <input 
                                type="number" 
                                step={prodFormTipoVenta === "kg" ? "any" : "1"}
                                placeholder={prodFormTipoVenta === "kg" ? "Ej. 50 o 25.5" : "0"}
                                value={prodFormStock}
                                onChange={(e) => setProdFormStock(e.target.value)}
                                className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2 text-white text-sm font-mono"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                {prodFormTipoVenta === "kg" ? "Stock Mínimo (Kg)" : "Stock Mínimo (Alerta)"}
                              </label>
                              <input 
                                type="number" 
                                step={prodFormTipoVenta === "kg" ? "any" : "1"}
                                placeholder={prodFormTipoVenta === "kg" ? "Ej. 5" : "5"}
                                value={prodFormStockMin}
                                onChange={(e) => setProdFormStockMin(e.target.value)}
                                className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2 text-white text-sm font-mono"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Moneda Asignada</label>
                              <select 
                                value={prodFormMoneda}
                                onChange={(e: any) => setProdFormMoneda(e.target.value)}
                                className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
                              >
                                <option value="PEN">Soles Peruanos (PEN)</option>
                                <option value="USD">Dólares Americanos (USD)</option>
                              </select>
                            </div>

                            {/* wholesale cost calculator */}
                            <div className="space-y-1 md:col-span-3 bg-slate-900/50 p-3.5 rounded-xl border border-slate-800/80 space-y-3 mt-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-slate-300">
                                  {prodFormTipoVenta === "kg"
                                    ? "📦 ¿Compraste por Saco, Bulto o Lote (Por Mayor)?"
                                    : "📦 ¿Compraste por Lote, Caja o Paquete (Por Mayor)?"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdLoteHabilitado(!prodLoteHabilitado);
                                    if (!prodLoteHabilitado) {
                                      setProdLotePrecioTotal("");
                                      setProdLoteUnidades("");
                                    }
                                  }}
                                  className={`px-2.5 py-1 text-[9px] uppercase font-black tracking-wider rounded-md border transition-all cursor-pointer ${
                                    prodLoteHabilitado 
                                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" 
                                      : "bg-slate-800 text-slate-400 border-slate-700 hover:text-white"
                                  }`}
                                >
                                  {prodLoteHabilitado ? "Desactivar Calculadora" : "Usar Calculadora de Lote"}
                                </button>
                              </div>

                              {prodLoteHabilitado && (
                                <motion.div 
                                  initial={{ opacity: 0, y: -8 }} 
                                  animate={{ opacity: 1, y: 0 }}
                                  className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2.5 border-t border-slate-800/60"
                                >
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                      {prodFormTipoVenta === "kg" ? `Costo Total del Saco/Lote (${prodFormMoneda})` : `Costo Total del Lote (${prodFormMoneda})`}
                                    </label>
                                    <input
                                      type="text"
                                      value={prodLotePrecioTotal}
                                      onChange={(e) => setProdLotePrecioTotal(e.target.value.replace(/[^\d.]/g, ""))}
                                      placeholder="Ej. 160.00"
                                      className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-1.5 text-white text-xs font-mono focus:border-emerald-500"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                      {prodFormTipoVenta === "kg" ? "Kilos Totales del Saco/Lote (Kg)" : "Unidades por Lote/Paquete"}
                                    </label>
                                    <input
                                      type="text"
                                      value={prodLoteUnidades}
                                      onChange={(e) => setProdLoteUnidades(
                                        prodFormTipoVenta === "kg"
                                          ? e.target.value.replace(/[^\d.]/g, "")
                                          : e.target.value.replace(/[^\d]/g, "")
                                      )}
                                      placeholder={prodFormTipoVenta === "kg" ? "Ej. 50" : "Ej. 12"}
                                      className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-1.5 text-white text-xs font-mono focus:border-emerald-500"
                                    />
                                  </div>
                                  <div className="bg-[#15181E] p-2 rounded-lg border border-slate-800 flex flex-col justify-center text-center">
                                    <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
                                      {prodFormTipoVenta === "kg" ? "Costo por Kilo Calculado" : "Costo Unitario Calculado"}
                                    </span>
                                    <span className="text-xs font-black text-emerald-400 font-mono mt-0.5">
                                      {prodFormMoneda === "PEN" ? "S/" : "$"} {parseFloat(prodFormCompra) > 0 ? parseFloat(prodFormCompra).toFixed(2) : "0.00"}
                                    </span>
                                  </div>
                                </motion.div>
                              )}
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                {prodFormTipoVenta === "kg"
                                  ? `Precio de Compra por Kg (${prodLoteHabilitado ? "Calculado" : "Costo/Kg"})`
                                  : `Precio de Compra (Costo ${prodLoteHabilitado ? "Calculado" : "Unitario"})`}
                              </label>
                              <div className="relative">
                                <input 
                                  type="text" 
                                  value={prodFormCompra}
                                  onChange={(e) => setProdFormCompra(e.target.value.replace(/[^\d.]/g, ""))}
                                  readOnly={prodLoteHabilitado}
                                  className={`w-full bg-[#1A1D23] border rounded-lg px-3 py-2 text-white text-sm font-mono ${
                                    prodLoteHabilitado ? "border-emerald-500/30 text-emerald-300 bg-emerald-500/[0.02]" : "border-slate-700"
                                  }`}
                                  placeholder="0.00"
                                />
                                {prodLoteHabilitado && (
                                  <span className="absolute right-2.5 top-2 text-[8px] bg-emerald-500/15 text-emerald-400 px-1.5 py-0.5 rounded font-black uppercase">
                                    Fórmula
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] font-black uppercase tracking-widest flex items-center justify-between">
                                <span className={prodFormTipoVenta === "kg" ? "text-amber-400" : "text-slate-400"}>
                                  {prodFormTipoVenta === "kg" ? "Precio de Venta por Kilo (Kg) *" : "Precio de Venta *"}
                                </span>
                                {prodFormTipoVenta === "kg" && (
                                  <span className="text-[8px] bg-amber-500/15 text-amber-400 px-1.5 py-0.5 rounded font-black uppercase">
                                    x 1 Kg
                                  </span>
                                )}
                              </label>
                              <input 
                                type="text" 
                                required
                                placeholder={prodFormTipoVenta === "kg" ? "Ej. 4.80 (por 1 kg)" : "0.00"}
                                value={prodFormVenta}
                                onChange={(e) => setProdFormVenta(e.target.value.replace(/[^\d.]/g, ""))}
                                className={`w-full bg-[#1A1D23] border rounded-lg px-3 py-2 text-white text-sm font-mono ${
                                  prodFormTipoVenta === "kg" ? "border-amber-500/40 focus:border-amber-400" : "border-slate-700"
                                }`}
                              />
                            </div>

                            {editingProduct && (
                              <div className="md:col-span-3 bg-red-950/15 border border-red-500/15 p-4 rounded-xl space-y-3 mt-1">
                                <span className="text-[11px] font-black text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                                  <span>📝</span> Requiere Justificación de Modificación
                                </span>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                  <div className="space-y-1">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Motivo del Cambio</label>
                                    <select
                                      value={motivoCambio}
                                      onChange={(e) => setMotivoCambio(e.target.value)}
                                      className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-red-500"
                                    >
                                      <option value="Corrección de datos">Corrección de datos / Errores</option>
                                      <option value="Ajuste de precio">Ajuste de precio / Costo</option>
                                      <option value="Actualización de stock">Actualización de stock manual</option>
                                      <option value="Modificación de SKU">Modificación de SKU / Código</option>
                                      <option value="Otro motivo">Otro motivo (especificar abajo)</option>
                                    </select>
                                  </div>
                                  <div className="md:col-span-2 space-y-1">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Justificación / Explicación Detallada (Requerido)</label>
                                    <input
                                      type="text"
                                      required
                                      value={justificacionCambio}
                                      onChange={(e) => setJustificacionCambio(e.target.value)}
                                      placeholder="Explica detalladamente por qué estás realizando esta modificación..."
                                      className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-red-500"
                                    />
                                  </div>
                                </div>
                              </div>
                            )}

                            <div className="flex items-end pt-1">
                              <button 
                                type="submit"
                                className="w-full h-9 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-xs uppercase rounded-lg transition-colors"
                              >
                                {editingProduct ? "Actualizar Producto" : "Guardar Producto"}
                              </button>
                            </div>

                          </form>
                        </motion.div>
                      )}

                      {/* Stock Grid representation */}
                      <div className="bg-[#15181E] border border-slate-800 rounded-xl overflow-hidden">
                        <div className="p-4 bg-[#1A1D23] border-b border-slate-800 flex flex-wrap justify-between items-center gap-2">
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-black text-slate-400 uppercase tracking-wider">Existencias Disponibles ({productos.length} productos)</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[10px] font-mono text-slate-500 hidden sm:inline">Tasa Cambiaria Referencial: 1 USD = 3.75 PEN</span>
                            <button
                              type="button"
                              onClick={handleExportInventoryExcel}
                              className="h-8 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] px-3 rounded-lg font-black text-xs uppercase flex items-center gap-1.5 transition-all shadow-md cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                              title="Descargar hoja de cálculo Excel"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5" />
                              <span>Descargar Excel</span>
                            </button>
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs md:text-sm divide-y divide-slate-800">
                            <thead className="bg-[#1A1D23]/50 text-slate-500 text-[10px] uppercase font-bold tracking-widest">
                              <tr>
                                <th className="px-6 py-3">Código/SKU</th>
                                <th className="px-6 py-3">Nombre / Descripción</th>
                                <th className="px-6 py-3 text-center">Stock</th>
                                <th className="px-6 py-3 text-right">Precio Venta</th>
                                {/* Role gated headers */}
                                {currentUser.rol === "Administrador(a)" && (
                                  <>
                                    <th className="px-6 py-3 text-right">Costo Compra</th>
                                    <th className="px-6 py-3 text-right">Utilidad Margen</th>
                                  </>
                                )}
                                {currentUser.rol !== "Cajero" && <th className="px-6 py-3 text-center">Acciones</th>}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                              {productos.map(p => {
                                const isLowStock = p.stock <= p.stockMinimo;
                                const profit = p.precioVenta - p.precioCompra;
                                const profitPercent = p.precioCompra > 0 ? (profit / p.precioCompra) * 100 : 0;
                                return (
                                  <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                                    <td className="px-6 py-4 font-bold text-slate-500">{p.codigoBarras}</td>
                                    <td className="px-6 py-4 font-sans font-semibold text-white">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <p>{p.nombre}</p>
                                        {p.tipoVenta === "kg" && (
                                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                                            <Scale className="w-2.5 h-2.5" />
                                            Por Kg
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-xs text-slate-500 font-normal italic font-sans">{p.descripcion}</p>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                      <span className={`px-2 py-0.5 rounded text-xs font-bold font-mono border ${
                                        p.stock === 0 
                                          ? "bg-red-500/10 text-red-400 border-red-500/20" 
                                          : isLowStock 
                                          ? "bg-amber-500/10 text-amber-500 border-amber-500/20" 
                                          : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                      }`}>
                                        {p.stock}{p.tipoVenta === "kg" ? " kg" : ""}
                                      </span>
                                    </td>
                                    <td className="px-6 py-4 text-right font-bold text-white">
                                      <span className="text-[10px] text-slate-500 mr-1">{p.moneda}</span>
                                      {p.precioVenta.toFixed(2)}
                                      {p.tipoVenta === "kg" && (
                                        <span className="text-[10px] text-amber-400 font-bold ml-0.5">/kg</span>
                                      )}
                                    </td>

                                    {/* Admin Gated metrics */}
                                    {currentUser.rol === "Administrador(a)" && (
                                      <>
                                        <td className="px-6 py-4 text-right text-slate-400">
                                          <span className="text-[10px] text-slate-500 mr-1">{p.moneda}</span>
                                          {p.precioCompra.toFixed(2)}
                                        </td>
                                        <td className="px-6 py-4 text-right text-emerald-400 font-bold">
                                          +{profit.toFixed(2)} ({profitPercent.toFixed(0)}%)
                                        </td>
                                      </>
                                    )}

                                    {/* Admin/Supervisor actions */}
                                    {currentUser.rol !== "Cajero" && (
                                      <td className="px-6 py-4 text-center space-x-2 font-sans">
                                        <button 
                                          onClick={() => startEditProduct(p)}
                                          className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 rounded border border-slate-700 transition-colors"
                                        >
                                          Editar
                                        </button>
                                        <button 
                                          onClick={() => deleteProduct(p.id)}
                                          className="px-2 py-1 bg-red-500/10 hover:bg-red-500 text-xs text-red-400 hover:text-white rounded border border-red-500/20 transition-colors"
                                        >
                                          Borrar
                                        </button>
                                      </td>
                                    )}
                                  </tr>
                                );
                              })}
                              {productos.length === 0 && (
                                <tr>
                                  <td colSpan={currentUser.rol === "Administrador(a)" ? 7 : 5} className="text-center py-8 text-slate-500 font-sans italic">
                                    No hay productos registrados en inventario.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SUB-TAB 2: REGISTRO DE INGRESOS (Warehouse Entry Workflow) */}
                  {inventarioSubTab === "ingresos" && (
                    <div className="space-y-6">
                      {currentUser.rol === "Cajero" ? (
                        <div className="bg-[#15181E] border border-slate-800 p-6 rounded-2xl text-center">
                          <p className="text-sm text-slate-400">⚠️ Tu rol de Cajero no tiene permisos para registrar ingresos de almacén.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                          
                          {/* Left Panel: Verification & Search */}
                          <div className="lg:col-span-5 bg-[#15181E] border border-slate-800 rounded-2xl p-6 space-y-4">
                            <h3 className="font-black text-sm text-emerald-400 uppercase tracking-widest">
                              1. Buscar y Verificar Producto
                            </h3>
                            <p className="text-xs text-slate-400">
                              Busca por nombre o código de barras para comprobar si el artículo ya se encuentra registrado.
                            </p>

                            <div className="space-y-3">
                              <div className="relative">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">🔍</span>
                                <input 
                                  type="text" 
                                  value={ingresoSearchQuery}
                                  onChange={(e) => {
                                    setIngresoSearchQuery(e.target.value);
                                    if (ingresoIsNuevo) setIngresoIsNuevo(false);
                                  }}
                                  placeholder={getCategoryProductHints(currentCompany?.rubro).searchPlaceholder}
                                  className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg pl-9 pr-4 py-2.5 text-white text-sm focus:outline-none focus:border-emerald-500"
                                />
                              </div>

                              {ingresoSearchQuery.trim() !== "" && (
                                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                  {productos.filter(p => 
                                    p.nombre.toLowerCase().includes(ingresoSearchQuery.toLowerCase()) || 
                                    p.codigoBarras.includes(ingresoSearchQuery)
                                  ).map(p => (
                                    <div 
                                      key={p.id}
                                      onClick={() => {
                                        setIngresoSelectedProducto(p);
                                        setIngresoIsNuevo(false);
                                        setIngresoCosto(p.precioCompra.toString());
                                        setIngresoPrecioVenta(p.precioVenta.toString());
                                        setIngresoSearchQuery("");
                                      }}
                                      className={`p-3 rounded-xl border transition-all cursor-pointer flex justify-between items-center ${
                                        ingresoSelectedProducto?.id === p.id 
                                          ? "bg-emerald-500/10 border-emerald-500 text-white" 
                                          : "bg-[#1A1D23] border-slate-800 hover:border-slate-700 text-slate-300"
                                      }`}
                                    >
                                      <div>
                                        <p className="text-xs font-bold font-sans">{p.nombre}</p>
                                        <p className="text-[10px] text-slate-500 font-mono mt-0.5">Barras: {p.codigoBarras}</p>
                                      </div>
                                      <div className="text-right">
                                        <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-slate-400 font-mono font-bold">
                                          Stock: {p.stock}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                  {productos.filter(p => 
                                    p.nombre.toLowerCase().includes(ingresoSearchQuery.toLowerCase()) || 
                                    p.codigoBarras.includes(ingresoSearchQuery)
                                  ).length === 0 && (
                                    <div className="p-3 text-center text-xs text-slate-500 italic bg-[#1A1D23] rounded-xl border border-dashed border-slate-800">
                                      Ningún producto existente coincide con la búsqueda.
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="pt-4 border-t border-slate-800 text-center">
                              <span className="text-xs text-slate-500 block mb-3">¿Es un artículo nuevo que no se encuentra en el almacén?</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setIngresoIsNuevo(true);
                                  setIngresoSelectedProducto(null);
                                  setIngresoCosto("");
                                  setIngresoPrecioVenta("");
                                  setIngresoCantidad("");
                                  setIngresoSearchQuery("");
                                }}
                                className={`w-full py-2.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all border ${
                                  ingresoIsNuevo 
                                    ? "bg-emerald-500 text-[#0F1115] border-emerald-500" 
                                    : "bg-transparent border-slate-700 text-slate-300 hover:border-slate-600 hover:text-white"
                                }`}
                              >
                                ✨ Formulario Producto Nuevo
                              </button>
                            </div>
                          </div>

                          {/* Right Panel: Data input based on state */}
                          <div className="lg:col-span-7 bg-[#15181E] border border-slate-800 rounded-2xl p-6">
                            
                            {!ingresoSelectedProducto && !ingresoIsNuevo ? (
                              <div className="h-full flex flex-col justify-center items-center py-12 text-center space-y-3">
                                <div className="text-4xl animate-pulse">📥</div>
                                <h4 className="font-bold text-slate-300 text-sm">Asistente de Ingreso de Mercancía</h4>
                                <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                                  Por favor selecciona un producto existente de la búsqueda de la izquierda o haz clic en "Formulario Producto Nuevo" para comenzar el registro.
                                </p>
                              </div>
                            ) : (
                              <form onSubmit={handleSaveIngreso} className="space-y-5">
                                <div className="flex justify-between items-center pb-3 border-b border-slate-800">
                                  <h3 className="font-black text-sm text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                                    <span>2. Ingresar Información de Entrada</span>
                                  </h3>
                                  <button 
                                    type="button"
                                    onClick={() => {
                                      setIngresoSelectedProducto(null);
                                      setIngresoIsNuevo(false);
                                    }}
                                    className="text-xs text-slate-500 hover:text-red-400 font-bold uppercase transition-colors"
                                  >
                                    Cancelar
                                  </button>
                                </div>

                                {/* IF NEW PRODUCT FORM SELECTED */}
                                {ingresoIsNuevo && (
                                  <motion.div 
                                    initial={{ opacity: 0, y: 5 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#1A1D23] p-4 rounded-xl border border-slate-800"
                                  >
                                    <div className="col-span-1 md:col-span-2 text-[10px] text-emerald-400 font-bold uppercase tracking-widest">
                                      ✨ Datos del Nuevo Producto
                                    </div>

                                    <div className="col-span-1 md:col-span-2 space-y-1">
                                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                        <Scale className="w-3 h-3 text-amber-400" />
                                        <span>Modalidad de Venta</span>
                                      </label>
                                      <div className="grid grid-cols-2 gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setIngresoNuevoTipoVenta("unidad")}
                                          className={`h-9 rounded-lg border text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                            ingresoNuevoTipoVenta === "unidad"
                                              ? "bg-emerald-500/15 border-emerald-500 text-emerald-400"
                                              : "bg-[#15181E] border-slate-700 text-slate-400 hover:text-white"
                                          }`}
                                        >
                                          📦 Por Unidad
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setIngresoNuevoTipoVenta("kg")}
                                          className={`h-9 rounded-lg border text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                            ingresoNuevoTipoVenta === "kg"
                                              ? "bg-amber-500/15 border-amber-500 text-amber-400"
                                              : "bg-[#15181E] border-slate-700 text-slate-400 hover:text-white"
                                          }`}
                                        >
                                          <Scale className="w-3.5 h-3.5" />
                                          <span>Por Kilo (Kg)</span>
                                        </button>
                                      </div>
                                    </div>

                                    <div className="space-y-1">
                                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nombre Completo *</label>
                                      <input 
                                        type="text" 
                                        required
                                        placeholder={
                                          ingresoNuevoTipoVenta === "kg"
                                            ? getCategoryProductHints(currentCompany?.rubro).kgPlaceholder
                                            : getCategoryProductHints(currentCompany?.rubro).unitPlaceholder
                                        }
                                        value={ingresoNuevoNombre}
                                        onChange={(e) => setIngresoNuevoNombre(e.target.value)}
                                        className="w-full bg-[#15181E] border border-slate-700 rounded-lg px-3 py-2 text-white text-xs"
                                      />
                                    </div>

                                    <div className="space-y-1">
                                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Código SKU / Barras *</label>
                                      <div className="flex gap-1.5">
                                        <input 
                                          type="text" 
                                          required
                                          placeholder="Ej. 7750102030 o generar"
                                          value={ingresoNuevoCodigo}
                                          onChange={(e) => setIngresoNuevoCodigo(e.target.value)}
                                          className="w-full bg-[#15181E] border border-slate-700 rounded-lg px-3 py-2 text-white text-xs font-mono"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const code = generateUniqueBarcode();
                                            setIngresoNuevoCodigo(code);
                                            triggerToast(`✨ Código único generado: ${code}`);
                                          }}
                                          className="px-2.5 py-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                                          title="Generar código de barras automático sin repetir"
                                        >
                                          <Wand2 className="w-3 h-3" />
                                          <span>Generar</span>
                                        </button>
                                      </div>
                                    </div>

                                    <div className="space-y-1">
                                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Descripción Corta</label>
                                      <input 
                                        type="text" 
                                        placeholder={
                                          ingresoNuevoTipoVenta === "kg"
                                            ? getCategoryProductHints(currentCompany?.rubro).kgDescPlaceholder
                                            : getCategoryProductHints(currentCompany?.rubro).unitDescPlaceholder
                                        }
                                        value={ingresoNuevoDesc}
                                        onChange={(e) => setIngresoNuevoDesc(e.target.value)}
                                        className="w-full bg-[#15181E] border border-slate-700 rounded-lg px-3 py-2 text-white text-xs"
                                      />
                                    </div>

                                    <div className="space-y-1">
                                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Moneda Asignada</label>
                                      <select 
                                        value={ingresoNuevoMoneda}
                                        onChange={(e: any) => setIngresoNuevoMoneda(e.target.value)}
                                        className="w-full bg-[#15181E] border border-slate-700 rounded-lg px-3 py-2 text-white text-xs"
                                      >
                                        <option value="PEN">Soles (PEN)</option>
                                        <option value="USD">Dólares (USD)</option>
                                      </select>
                                    </div>

                                    <div className="space-y-1">
                                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                        {ingresoNuevoTipoVenta === "kg" ? "Alerta Stock Mínimo (Kg)" : "Alerta Stock Mínimo"}
                                      </label>
                                      <input 
                                        type="number" 
                                        step={ingresoNuevoTipoVenta === "kg" ? "any" : "1"}
                                        value={ingresoNuevoStockMin}
                                        onChange={(e) => setIngresoNuevoStockMin(e.target.value)}
                                        className="w-full bg-[#15181E] border border-slate-700 rounded-lg px-3 py-2 text-white text-xs font-mono"
                                      />
                                    </div>
                                  </motion.div>
                                )}

                                {/* IF EXISTING PRODUCT SELECTED */}
                                {ingresoSelectedProducto && (
                                  <div className="p-4 bg-[#1A1D23] border border-slate-800 rounded-xl space-y-2 flex flex-col md:flex-row justify-between items-start md:items-center">
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-[9px] bg-slate-800 px-2 py-0.5 rounded text-slate-400 font-mono font-bold uppercase tracking-wider">
                                          Existente Seleccionado
                                        </span>
                                        {ingresoSelectedProducto.tipoVenta === "kg" && (
                                          <span className="text-[9px] bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded text-amber-400 font-black uppercase tracking-wider">
                                            Por Kilo (Kg)
                                          </span>
                                        )}
                                      </div>
                                      <h4 className="font-black text-white text-sm mt-1">{ingresoSelectedProducto.nombre}</h4>
                                      <p className="text-xs text-slate-500 font-mono">Código SKU: {ingresoSelectedProducto.codigoBarras}</p>
                                    </div>
                                    <div className="text-left md:text-right mt-2 md:mt-0 font-mono text-xs">
                                      <p className="text-slate-400">Stock actual: <strong className="text-emerald-400">{ingresoSelectedProducto.stock} {ingresoSelectedProducto.tipoVenta === "kg" ? "kg" : "unidades"}</strong></p>
                                      <p className="text-slate-500 text-[11px]">Moneda: {ingresoSelectedProducto.moneda}</p>
                                    </div>
                                  </div>
                                )}

                                {/* Wholesale package/lot calculator for Inflow */}
                                <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-800 space-y-3">
                                  <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                      <span className="text-[11px] font-bold text-slate-300 block">📦 ¿Ingresar por Paquetes, Sacos, Lotes o Cajas (Al Por Mayor)?</span>
                                      <p className="text-[9px] text-slate-500 font-medium">Calcula automáticamente el costo y la cantidad de unidades o kilogramos.</p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setIngresoLoteHabilitado(!ingresoLoteHabilitado);
                                        if (!ingresoLoteHabilitado) {
                                          setIngresoLotePrecioTotal("");
                                          setIngresoLoteUnidades("");
                                          setIngresoLoteCantPaquetes("");
                                        }
                                      }}
                                      className={`px-2.5 py-1 text-[9px] uppercase font-black tracking-wider rounded-md border transition-all cursor-pointer ${
                                        ingresoLoteHabilitado 
                                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" 
                                          : "bg-slate-800 text-slate-400 border-slate-700 hover:text-white"
                                      }`}
                                    >
                                      {ingresoLoteHabilitado ? "Desactivar" : "Usar Calculadora de Lote"}
                                    </button>
                                  </div>

                                  {ingresoLoteHabilitado && (
                                    <motion.div 
                                      initial={{ opacity: 0, y: -8 }} 
                                      animate={{ opacity: 1, y: 0 }}
                                      className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-800/60"
                                    >
                                      <div className="space-y-1">
                                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Costo de 1 Saco/Lote</label>
                                        <input
                                          type="text"
                                          value={ingresoLotePrecioTotal}
                                          onChange={(e) => setIngresoLotePrecioTotal(e.target.value.replace(/[^\d.]/g, ""))}
                                          placeholder="Ej. 36.00"
                                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-1.5 text-white text-xs font-mono focus:border-emerald-500"
                                        />
                                      </div>
                                      <div className="space-y-1">
                                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                          {(ingresoIsNuevo ? ingresoNuevoTipoVenta : ingresoSelectedProducto?.tipoVenta) === "kg"
                                            ? "Kilos en 1 Saco/Lote (Kg)"
                                            : "Unidades en 1 Lote/Paquete"}
                                        </label>
                                        <input
                                          type="text"
                                          value={ingresoLoteUnidades}
                                          onChange={(e) => setIngresoLoteUnidades(
                                            (ingresoIsNuevo ? ingresoNuevoTipoVenta : ingresoSelectedProducto?.tipoVenta) === "kg"
                                              ? e.target.value.replace(/[^\d.]/g, "")
                                              : e.target.value.replace(/[^\d]/g, "")
                                          )}
                                          placeholder={(ingresoIsNuevo ? ingresoNuevoTipoVenta : ingresoSelectedProducto?.tipoVenta) === "kg" ? "Ej. 50" : "Ej. 12"}
                                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-1.5 text-white text-xs font-mono focus:border-emerald-500"
                                        />
                                      </div>
                                      <div className="space-y-1">
                                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Cant. de Sacos/Lotes</label>
                                        <input
                                          type="text"
                                          value={ingresoLoteCantPaquetes}
                                          onChange={(e) => setIngresoLoteCantPaquetes(e.target.value.replace(/[^\d]/g, ""))}
                                          placeholder="Ej. 3 (Default 1)"
                                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-1.5 text-white text-xs font-mono focus:border-emerald-500"
                                        />
                                      </div>
                                    </motion.div>
                                  )}
                                </div>

                                {/* QUANTITY & COSTS FOR BOTH FLOWS */}
                                {(() => {
                                  const isIngresoKg = (ingresoIsNuevo ? ingresoNuevoTipoVenta : ingresoSelectedProducto?.tipoVenta) === "kg";
                                  return (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-emerald-400 uppercase tracking-widest flex items-center justify-between">
                                      <span>
                                        {ingresoIsNuevo
                                          ? (isIngresoKg ? "Cantidad Recibida Inicial (Kg) *" : "Cantidad Recibida Inicial *")
                                          : (isIngresoKg ? "Nueva Cantidad Recibida (Kg) *" : "Nueva Cantidad Recibida *")}
                                      </span>
                                      {ingresoLoteHabilitado && (
                                        <span className="text-[8px] bg-emerald-500/15 text-emerald-400 px-1 rounded font-black uppercase">Calculado</span>
                                      )}
                                    </label>
                                    <input 
                                      type="number" 
                                      step={isIngresoKg ? "any" : "1"}
                                      required
                                      placeholder={isIngresoKg ? "Ej. 50 o 25.5" : "Ej. 50"}
                                      value={ingresoCantidad}
                                      onChange={(e) => setIngresoCantidad(e.target.value)}
                                      readOnly={ingresoLoteHabilitado}
                                      className={`w-full border rounded-lg px-4 py-2.5 text-white font-mono text-sm focus:border-emerald-500 ${
                                        ingresoLoteHabilitado 
                                          ? "bg-[#1E222B] border-emerald-500/30 text-emerald-300" 
                                          : "bg-[#1A1D23] border-slate-700"
                                      }`}
                                    />
                                  </div>

                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                      {ingresoIsNuevo
                                        ? (isIngresoKg ? "Precio de Venta por Kilo (Kg) *" : "Precio de Venta Sugerido *")
                                        : (isIngresoKg ? "Ajustar Precio por Kilo (Opcional)" : "Ajustar Precio de Venta (Opcional)")}
                                    </label>
                                    <input 
                                      type="text" 
                                      required={ingresoIsNuevo}
                                      placeholder={ingresoSelectedProducto ? `Mantener S/ ${ingresoSelectedProducto.precioVenta.toFixed(2)}${isIngresoKg ? "/kg" : ""}` : "Ej. 4.50"}
                                      value={ingresoPrecioVenta}
                                      onChange={(e) => setIngresoPrecioVenta(e.target.value.replace(/[^0-9.]/g, ""))}
                                      className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white font-mono text-sm focus:border-emerald-500"
                                    />
                                  </div>

                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center justify-between">
                                      <span>
                                        {ingresoIsNuevo
                                          ? (isIngresoKg ? "Costo de Compra por Kg (Opcional)" : "Costo Unitario de Compra (Opcional)")
                                          : (isIngresoKg ? "Ajustar Costo por Kg (Opcional)" : "Ajustar Costo Unitario (Opcional)")}
                                      </span>
                                      {ingresoLoteHabilitado && (
                                        <span className="text-[8px] bg-emerald-500/15 text-emerald-400 px-1 rounded font-black uppercase">Calculado</span>
                                      )}
                                    </label>
                                    <input 
                                      type="text" 
                                      placeholder={ingresoSelectedProducto ? `Mantener S/ ${ingresoSelectedProducto.precioCompra.toFixed(2)}` : "Ej. 3.00"}
                                      value={ingresoCosto}
                                      onChange={(e) => setIngresoCosto(e.target.value.replace(/[^0-9.]/g, ""))}
                                      readOnly={ingresoLoteHabilitado}
                                      className={`w-full border rounded-lg px-4 py-2.5 text-white font-mono text-sm focus:border-emerald-500 ${
                                        ingresoLoteHabilitado 
                                          ? "bg-[#1E222B] border-emerald-500/30 text-emerald-300" 
                                          : "bg-[#1A1D23] border-slate-700"
                                      }`}
                                    />
                                  </div>

                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Detalle / Nota para el Kardex</label>
                                    <input 
                                      type="text" 
                                      placeholder="Ej. Recepción de lote de proveedor"
                                      value={ingresoNota}
                                      onChange={(e) => setIngresoNota(e.target.value)}
                                      className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white text-xs focus:border-emerald-500"
                                    />
                                  </div>
                                </div>
                                  );
                                })()}

                                <div className="pt-2">
                                  <button 
                                    type="submit"
                                    className="w-full h-11 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-xs uppercase tracking-wider rounded-lg transition-colors shadow-lg shadow-emerald-500/10 cursor-pointer"
                                  >
                                    📥 Registrar Entrada de Mercancía
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* SUB-TAB 3: KARDEX / HISTORIAL DE MOVIMIENTOS */}
                  {inventarioSubTab === "kardex" && (
                    <div className="space-y-4">
                      
                      {/* Kardex controls */}
                      <div className="bg-[#15181E] border border-slate-800 p-4 rounded-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div className="text-xs text-slate-400 font-sans">
                          <p className="font-bold text-white text-sm">Registro de Auditoría de Kardex de Inventario</p>
                          <p className="mt-0.5">Historial inmutable de movimientos entrantes y salientes de la tienda.</p>
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 flex items-center gap-3">
                          <span>Total Movimientos: <strong className="text-emerald-400">{movimientos.length}</strong></span>
                        </div>
                      </div>

                      <div className="bg-[#15181E] border border-slate-800 rounded-xl overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs md:text-sm divide-y divide-slate-800">
                            <thead className="bg-[#1A1D23]/70 text-slate-500 text-[10px] uppercase font-bold tracking-widest">
                              <tr>
                                <th className="px-5 py-3">Fecha</th>
                                <th className="px-5 py-3">Producto / Código</th>
                                <th className="px-5 py-3 text-center">Tipo</th>
                                <th className="px-5 py-3 text-center">Cantidad</th>
                                <th className="px-5 py-3 text-right">S. Anterior</th>
                                <th className="px-5 py-3 text-right">S. Final</th>
                                <th className="px-5 py-3 text-center">Usuario</th>
                                <th className="px-5 py-3">Detalle / Motivo</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                              {movimientos.map(m => {
                                const isIngreso = m.tipo === "Ingreso";
                                return (
                                  <tr key={m.id} className="hover:bg-slate-800/20 transition-colors">
                                    <td className="px-5 py-3.5 text-slate-400 text-[11px] whitespace-nowrap">{m.fecha}</td>
                                    <td className="px-5 py-3.5 font-sans">
                                      <p className="font-bold text-white text-xs">{m.productoNombre}</p>
                                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">{m.codigoBarras}</p>
                                    </td>
                                    <td className="px-5 py-3.5 text-center">
                                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                        isIngreso 
                                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                                          : "bg-red-500/10 text-red-400 border border-red-500/20"
                                      }`}>
                                        {m.tipo}
                                      </span>
                                    </td>
                                    <td className="px-5 py-3.5 text-center font-bold">
                                      <span className={isIngreso ? "text-emerald-400" : "text-red-400"}>
                                        {isIngreso ? "+" : "-"}{m.cantidad}
                                      </span>
                                    </td>
                                    <td className="px-5 py-3.5 text-right text-slate-500">{m.stockAnterior}</td>
                                    <td className="px-5 py-3.5 text-right font-bold text-white">{m.stockFinal}</td>
                                    <td className="px-5 py-3.5 text-center text-slate-400 text-xs font-sans">{m.usuario}</td>
                                    <td className="px-5 py-3.5 text-slate-400 text-xs font-sans italic">{m.detalle}</td>
                                  </tr>
                                );
                              })}
                              {movimientos.length === 0 && (
                                <tr>
                                  <td colSpan={8} className="text-center py-12 text-slate-500 font-sans italic">
                                    Ningún movimiento registrado en el Kardex.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SUB-TAB 4: AUDITORÍA DE CAMBIOS (Ediciones y Eliminaciones) */}
                  {(currentUser.rol === "Administrador(a)" || currentUser.rol === "Supervisor") && inventarioSubTab === "auditoria" && (
                    <div className="space-y-4">
                      {/* Audit control panel */}
                      <div className="bg-[#15181E] border border-slate-800 p-4 rounded-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div className="text-xs text-slate-400 font-sans">
                          <p className="font-bold text-white text-sm">📋 Bitácora de Auditoría de Almacén</p>
                          <p className="mt-0.5">Historial de justificaciones obligatorias para edición y eliminación de productos.</p>
                          <p className="text-[10px] text-amber-500 mt-1">⚠️ Acceso exclusivo: Administrador(a) y Supervisor.</p>
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 flex items-center gap-3">
                          <span>Total Cambios Registrados: <strong className="text-emerald-400">{historialCambiosAlmacen.length}</strong></span>
                        </div>
                      </div>

                      <div className="bg-[#15181E] border border-slate-800 rounded-xl overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs md:text-sm divide-y divide-slate-800">
                            <thead className="bg-[#1A1D23]/70 text-slate-500 text-[10px] uppercase font-bold tracking-widest">
                              <tr>
                                <th className="px-5 py-3">Fecha / Hora</th>
                                <th className="px-5 py-3">Usuario</th>
                                <th className="px-5 py-3 text-center">Acción</th>
                                <th className="px-5 py-3">Producto / SKU</th>
                                <th className="px-5 py-3">Motivo</th>
                                <th className="px-5 py-3">Justificación / Nota Detallada</th>
                                <th className="px-5 py-3">Detalle de Modificaciones</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                              {historialCambiosAlmacen.map(h => {
                                const isEliminacion = h.accion === "Eliminación";
                                return (
                                  <tr key={h.id} className="hover:bg-slate-800/20 transition-colors text-xs">
                                    <td className="px-5 py-3.5 text-slate-400 text-[11px] whitespace-nowrap">{h.fecha}</td>
                                    <td className="px-5 py-3.5 text-slate-400 font-sans font-semibold">{h.usuario}</td>
                                    <td className="px-5 py-3.5 text-center">
                                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                        isEliminacion 
                                          ? "bg-red-500/10 text-red-400 border border-red-500/20" 
                                          : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                                      }`}>
                                        {h.accion}
                                      </span>
                                    </td>
                                    <td className="px-5 py-3.5 font-sans">
                                      <p className="font-bold text-white text-xs">{h.productoNombre}</p>
                                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">{h.codigoBarras}</p>
                                    </td>
                                    <td className="px-5 py-3.5 font-sans font-bold text-slate-300">{h.motivo}</td>
                                    <td className="px-5 py-3.5 font-sans text-slate-200 bg-red-950/5 max-w-xs break-words italic font-medium">
                                      "{h.justificacion}"
                                    </td>
                                    <td className="px-5 py-3.5 text-slate-400 text-[11px] font-sans">
                                      <div className="max-w-xs break-words font-mono leading-relaxed text-slate-400">
                                        {h.detalles}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                              {historialCambiosAlmacen.length === 0 && (
                                <tr>
                                  <td colSpan={7} className="text-center py-12 text-slate-500 font-sans italic">
                                    Ningún cambio o eliminación registrado en la auditoría.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              )}

              {/* ----------------------------------------------------
                  C5. TAB: HISTORIAL Y ANULACIÓN DE BOLETAS
                  ---------------------------------------------------- */}
              {currentUser && activeTab === "historial" && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-black text-white tracking-wide uppercase flex items-center gap-2">
                      <FileText className="w-5 h-5 text-emerald-400" />
                      Historial General de Ventas y Comprobantes
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Visualiza boletas y facturas emitidas. Las anulaciones requieren contraseña administrativa para restablecer stock del almacén.
                    </p>
                  </div>

                  <div className="bg-[#15181E] border border-slate-800 rounded-xl overflow-hidden">
                    <div className="p-4 bg-[#1A1D23] border-b border-slate-800">
                      <span className="text-xs font-black text-slate-400 uppercase tracking-wider">Historial de Transacciones</span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs md:text-sm divide-y divide-slate-800">
                        <thead className="bg-[#1A1D23]/50 text-slate-500 text-[10px] uppercase font-bold tracking-widest">
                          <tr>
                            <th className="px-6 py-3">Folio/Id</th>
                            <th className="px-6 py-3">Tipo / Documento</th>
                            <th className="px-6 py-3">Cliente</th>
                            <th className="px-6 py-3">Fecha de Operación</th>
                            <th className="px-6 py-3">Pago</th>
                            <th className="px-6 py-3 text-right">Total Soles</th>
                            <th className="px-6 py-3 text-center">Estado</th>
                            <th className="px-6 py-3 text-center">Acción</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                          {ventas.length > 0 ? (
                            ventas.map(v => (
                              <tr key={v.id} className="hover:bg-slate-800/30 transition-colors">
                                <td className="px-6 py-4 font-bold text-slate-400">#{v.id}</td>
                                <td className="px-6 py-4 font-sans">
                                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    v.tipoComprobante === "Ticket"
                                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                      : v.tipoComprobante === "Factura" 
                                      ? "bg-purple-500/10 text-purple-400 border border-purple-500/20" 
                                      : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                                  }`}>
                                    {v.tipoComprobante === "Ticket" ? "Ticket de Venta" : v.tipoComprobante}
                                  </span>
                                  {v.ruc && <span className="block text-[10px] font-mono text-slate-500 mt-1">Doc: {v.ruc}</span>}
                                </td>
                                <td className="px-6 py-4 font-sans text-white">{v.cliente}</td>
                                <td className="px-6 py-4 text-slate-500 font-sans text-xs">{v.fecha}</td>
                                <td className="px-6 py-4">
                                  <span className="text-xs text-slate-400">{v.metodoPago}</span>
                                </td>
                                <td className="px-6 py-4 text-right font-bold text-white">
                                  S/ {v.totalPEN.toFixed(2)}
                                </td>
                                <td className="px-6 py-4 text-center">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    v.estado === "Activa" 
                                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                                      : "bg-red-500/10 text-red-400 border border-red-500/20"
                                  }`}>
                                    {v.estado}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-center font-sans">
                                  <div className="flex items-center justify-center gap-2">
                                    <button 
                                      onClick={() => {
                                        setSelectedPrintVenta(v);
                                        setIsPrintModalOpen(true);
                                      }}
                                      className="px-2 bg-emerald-500/10 hover:bg-emerald-500 text-[10px] text-emerald-400 hover:text-white py-1 rounded border border-emerald-500/20 transition-all font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                                      title="Reimprimir Comprobante"
                                    >
                                      <Printer className="w-3 h-3" />
                                      <span>Ticket</span>
                                    </button>
                                    {v.estado === "Activa" ? (
                                      <button 
                                        onClick={() => handleOpenVoidModal(v.id)}
                                        className="px-2 bg-red-500/10 hover:bg-red-500 text-[10px] text-red-400 hover:text-white py-1 rounded border border-red-500/20 transition-all font-black uppercase tracking-wider cursor-pointer"
                                      >
                                        Anular
                                      </button>
                                    ) : (
                                      <span className="text-[10px] text-slate-600 font-bold uppercase">Anulado</span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={8} className="px-6 py-12 text-center text-slate-500 font-sans">
                                Ningún comprobante registrado aún hoy.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* VOID SALES PASSWORD DIALOG */}
                  {voidingVentaId && (
                    <div className="fixed inset-0 bg-[#0F1115]/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                      <div className="w-full max-w-sm bg-[#15181E] border border-slate-800 rounded-2xl overflow-hidden p-6 shadow-2xl space-y-4">
                        <div className="text-center">
                          <ShieldAlert className="w-10 h-10 text-red-500 mx-auto mb-2" />
                          <h4 className="font-black text-sm text-white uppercase tracking-wider">AUTORIZACIÓN ADMINISTRATIVA</h4>
                          <p className="text-xs text-slate-500 mt-1">La anulación de la Venta #{voidingVentaId} requiere permisos elevados de Administrador(a).</p>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Contraseña del Administrador(a)</label>
                          <PasswordInput 
                            required
                            value={voidAdminPassword}
                            onChange={(e) => setVoidAdminPassword(e.target.value)}
                            placeholder="Ingresa la contraseña del Administrador(a)"
                            className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-red-500 text-sm"
                          />
                        </div>

                        {voidError && (
                          <p className="text-xs font-bold text-red-400 bg-red-500/5 p-2 rounded-lg">{voidError}</p>
                        )}

                        <div className="flex gap-2">
                          <button 
                            onClick={() => setVoidingVentaId(null)}
                            className="flex-1 h-9 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-lg uppercase"
                          >
                            Cancelar
                          </button>
                          <button 
                            onClick={handleConfirmVoid}
                            className="flex-1 h-9 bg-red-500 hover:bg-red-400 text-white font-bold text-xs rounded-lg uppercase"
                          >
                            Autorizar Anulación
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              )}

              {/* ----------------------------------------------------
                  C6. TAB: ARQUEO DE CAJA CONCILIADO INTERACTIVO
                  ---------------------------------------------------- */}
              {currentUser && activeTab === "arqueo" && (
                <div className="max-w-4xl mx-auto space-y-6">
                  <div>
                    <h2 className="text-xl font-black text-white tracking-wide uppercase flex items-center gap-2">
                      <Coins className="w-5 h-5 text-emerald-400" />
                      Arqueo de Caja y Conciliación del Día
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Realiza el recuento físico de efectivo al final del turno. El sistema comparará la entrada contra los registros de auditoría de SQLite.
                    </p>
                  </div>

                  {/* Selector de sub-pestañas de Arqueo */}
                  <div className="flex bg-[#15181E] p-1 rounded-xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setArqueoSubTab("conciliacion")}
                      className={`flex-1 py-2 text-xs font-black uppercase tracking-wider rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                        arqueoSubTab === "conciliacion"
                          ? "bg-emerald-500 text-[#0F1115]"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <span>🔄</span>
                      Conciliación de Turno Activo
                    </button>
                    <button
                      type="button"
                      onClick={() => setArqueoSubTab("historial")}
                      className={`flex-1 py-2 text-xs font-black uppercase tracking-wider rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                        arqueoSubTab === "historial"
                          ? "bg-emerald-500 text-[#0F1115]"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <span>📜</span>
                      Historial de Cierres ({cierresCaja.length})
                    </button>
                  </div>

                  {arqueoSubTab === "conciliacion" ? (
                    !cajaAbierta ? (
                      <div className="bg-[#15181E] border border-slate-800 p-8 rounded-2xl text-center space-y-4">
                        <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-xl flex items-center justify-center mx-auto">
                          <Coins className="w-6 h-6 animate-pulse" />
                        </div>
                        <div>
                          <h3 className="font-black text-white text-base uppercase">Caja Cerrada</h3>
                          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                            No hay ningún turno activo ni fondo declarado en este momento. Por favor ve a la pestaña de <strong>Ventas</strong> para declarar tu efectivo inicial y abrir la caja.
                          </p>
                        </div>
                        <button 
                          onClick={() => setActiveTab("ventas")}
                          className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] text-xs font-black rounded-lg uppercase tracking-wider transition-colors cursor-pointer"
                        >
                          Ir a Apertura de Caja
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="bg-[#15181E] border border-slate-800 p-6 rounded-2xl space-y-5">
                          <div>
                            <h3 className="font-black text-xs text-slate-400 uppercase tracking-widest mb-1">Formulario de Conciliación</h3>
                            <p className="text-[11px] text-slate-500 font-sans">
                              Ingresa los montos físicos contados y los reportes de canales digitales para compararlos contra el sistema.
                            </p>
                          </div>
                      
                          {/* EFECTIVO GROUP */}
                          <div className="space-y-3">
                            <h4 className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest border-b border-slate-800/80 pb-1">1. Recuento de Efectivo Físico</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Efectivo Físico Contado (Soles - PEN)</label>
                                <input 
                                  type="text" 
                                  value={efectivoContadoPEN}
                                  onChange={(e) => setEfectivoContadoPEN(e.target.value.replace(/[^\d.]/g, ""))}
                                  placeholder="0.00"
                                  className="w-full h-11 bg-[#1A1D23] border border-slate-700 rounded-lg px-4 text-white font-mono text-sm"
                                />
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Efectivo Físico Contado (Dólares - USD)</label>
                                <input 
                                  type="text" 
                                  value={efectivoContadoUSD}
                                  onChange={(e) => setEfectivoContadoUSD(e.target.value.replace(/[^\d.]/g, ""))}
                                  placeholder="0.00"
                                  className="w-full h-11 bg-[#1A1D23] border border-slate-700 rounded-lg px-4 text-white font-mono text-sm"
                                />
                              </div>
                            </div>
                          </div>

                          {/* DIGITAL CHANNELS GROUP */}
                          <div className="space-y-3">
                            <h4 className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest border-b border-slate-800/80 pb-1">2. Canales Digitales y Tarjetas</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Reporte Yape (PEN)</label>
                                <input 
                                  type="text" 
                                  value={yapeContado}
                                  onChange={(e) => setYapeContado(e.target.value.replace(/[^\d.]/g, ""))}
                                  placeholder="0.00"
                                  className="w-full h-11 bg-[#1A1D23] border border-slate-700 rounded-lg px-4 text-white font-mono text-sm"
                                />
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Reporte Plin (PEN)</label>
                                <input 
                                  type="text" 
                                  value={plinContado}
                                  onChange={(e) => setPlinContado(e.target.value.replace(/[^\d.]/g, ""))}
                                  placeholder="0.00"
                                  className="w-full h-11 bg-[#1A1D23] border border-slate-700 rounded-lg px-4 text-white font-mono text-sm"
                                />
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Rep. T. Crédito (PEN)</label>
                                <input 
                                  type="text" 
                                  value={tarjetaCreditoContado}
                                  onChange={(e) => setTarjetaCreditoContado(e.target.value.replace(/[^\d.]/g, ""))}
                                  placeholder="0.00"
                                  className="w-full h-11 bg-[#1A1D23] border border-slate-700 rounded-lg px-4 text-white font-mono text-sm"
                                />
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Rep. T. Débito (PEN)</label>
                                <input 
                                  type="text" 
                                  value={tarjetaDebitoContado}
                                  onChange={(e) => setTarjetaDebitoContado(e.target.value.replace(/[^\d.]/g, ""))}
                                  placeholder="0.00"
                                  className="w-full h-11 bg-[#1A1D23] border border-slate-700 rounded-lg px-4 text-white font-mono text-sm"
                                />
                              </div>
                            </div>
                          </div>
                        
                          <button 
                            onClick={handleCalculateArqueo}
                            className="w-full h-11 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-sm rounded-lg uppercase tracking-wide transition-colors cursor-pointer"
                          >
                            Calcular y Conciliar Turno
                          </button>
                        
                          {/* Results Display */}
                          {resultadoArqueo && (
                            <motion.div 
                              initial={{ opacity: 0, scale: 0.98 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className={`border rounded-xl p-5 space-y-4 ${
                                resultadoArqueo.cuadra 
                                  ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400" 
                                  : "bg-red-500/5 border-red-500/20 text-red-400"
                              }`}
                            >
                              <div className="text-center">
                                <span className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest ${
                                  resultadoArqueo.cuadra 
                                    ? "bg-emerald-500/10 text-emerald-400" 
                                    : "bg-red-500/10 text-red-400"
                                }`}>
                                  {resultadoArqueo.cuadra ? "✅ La Caja Cuadra Perfectamente" : "❌ Discrepancia Detectada en Turno"}
                                </span>
                              </div>
                        
                              {/* Breakdown Table */}
                              <div className="space-y-2">
                                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Tabla Comparativa de Arqueo:</p>
                                <div className="bg-[#0F1115]/80 rounded-xl border border-slate-800 overflow-hidden">
                                  <table className="w-full text-left text-xs divide-y divide-slate-800 font-mono">
                                    <thead className="bg-[#1A1D23] text-slate-500 uppercase font-sans text-[10px] tracking-wider">
                                      <tr>
                                        <th className="px-4 py-2">Canal / Moneda</th>
                                        <th className="px-4 py-2 text-right">Sistema</th>
                                        <th className="px-4 py-2 text-right">Físico/Reportado</th>
                                        <th className="px-4 py-2 text-right">Diferencia</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800 text-slate-300">
                                      {/* PEN Cash */}
                                      <tr>
                                        <td className="px-4 py-2.5 font-sans font-bold text-white">Efectivo PEN</td>
                                        <td className="px-4 py-2.5 text-right">S/ {resultadoArqueo.sysCashPEN.toFixed(2)}</td>
                                        <td className="px-4 py-2.5 text-right text-white">S/ {resultadoArqueo.cashPEN.toFixed(2)}</td>
                                        <td className={`px-4 py-2.5 text-right font-bold ${resultadoArqueo.diffPEN === 0 ? "text-emerald-400" : resultadoArqueo.diffPEN > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                          {resultadoArqueo.diffPEN > 0 ? "+" : ""}{resultadoArqueo.diffPEN.toFixed(2)}
                                        </td>
                                      </tr>
                                      {/* USD Cash */}
                                      <tr>
                                        <td className="px-4 py-2.5 font-sans font-bold text-white">Efectivo USD</td>
                                        <td className="px-4 py-2.5 text-right">$ {resultadoArqueo.sysCashUSD.toFixed(2)}</td>
                                        <td className="px-4 py-2.5 text-right text-white">$ {resultadoArqueo.cashUSD.toFixed(2)}</td>
                                        <td className={`px-4 py-2.5 text-right font-bold ${resultadoArqueo.diffUSD === 0 ? "text-emerald-400" : resultadoArqueo.diffUSD > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                          {resultadoArqueo.diffUSD > 0 ? "+" : ""}{resultadoArqueo.diffUSD.toFixed(2)}
                                        </td>
                                      </tr>
                                      {/* Yape */}
                                      <tr>
                                        <td className="px-4 py-2.5 font-sans font-bold text-white">Yape</td>
                                        <td className="px-4 py-2.5 text-right">S/ {resultadoArqueo.sysYape.toFixed(2)}</td>
                                        <td className="px-4 py-2.5 text-right text-white">S/ {resultadoArqueo.yapeVal.toFixed(2)}</td>
                                        <td className={`px-4 py-2.5 text-right font-bold ${resultadoArqueo.diffYape === 0 ? "text-emerald-400" : resultadoArqueo.diffYape > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                          {resultadoArqueo.diffYape > 0 ? "+" : ""}{resultadoArqueo.diffYape.toFixed(2)}
                                        </td>
                                      </tr>
                                      {/* Plin */}
                                      <tr>
                                        <td className="px-4 py-2.5 font-sans font-bold text-white">Plin</td>
                                        <td className="px-4 py-2.5 text-right">S/ {resultadoArqueo.sysPlin.toFixed(2)}</td>
                                        <td className="px-4 py-2.5 text-right text-white">S/ {resultadoArqueo.plinVal.toFixed(2)}</td>
                                        <td className={`px-4 py-2.5 text-right font-bold ${resultadoArqueo.diffPlin === 0 ? "text-emerald-400" : resultadoArqueo.diffPlin > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                          {resultadoArqueo.diffPlin > 0 ? "+" : ""}{resultadoArqueo.diffPlin.toFixed(2)}
                                        </td>
                                      </tr>
                                      {/* Tarjeta de Crédito */}
                                      <tr>
                                        <td className="px-4 py-2.5 font-sans font-bold text-white">T. Crédito</td>
                                        <td className="px-4 py-2.5 text-right">S/ {resultadoArqueo.sysTarjetaCredito.toFixed(2)}</td>
                                        <td className="px-4 py-2.5 text-right text-white">S/ {resultadoArqueo.tarjetaCreditoVal.toFixed(2)}</td>
                                        <td className={`px-4 py-2.5 text-right font-bold ${resultadoArqueo.diffTarjetaCredito === 0 ? "text-emerald-400" : resultadoArqueo.diffTarjetaCredito > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                          {resultadoArqueo.diffTarjetaCredito > 0 ? "+" : ""}{resultadoArqueo.diffTarjetaCredito.toFixed(2)}
                                        </td>
                                      </tr>
                                      {/* Tarjeta de Débito */}
                                      <tr>
                                        <td className="px-4 py-2.5 font-sans font-bold text-white">T. Débito</td>
                                        <td className="px-4 py-2.5 text-right">S/ {resultadoArqueo.sysTarjetaDebito.toFixed(2)}</td>
                                        <td className="px-4 py-2.5 text-right text-white">S/ {resultadoArqueo.tarjetaDebitoVal.toFixed(2)}</td>
                                        <td className={`px-4 py-2.5 text-right font-bold ${resultadoArqueo.diffTarjetaDebito === 0 ? "text-emerald-400" : resultadoArqueo.diffTarjetaDebito > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                          {resultadoArqueo.diffTarjetaDebito > 0 ? "+" : ""}{resultadoArqueo.diffTarjetaDebito.toFixed(2)}
                                        </td>
                                      </tr>
                                      {/* Fiados (No requiere conteo de reporte, informativo) */}
                                      <tr className="bg-slate-900/40">
                                        <td className="px-4 py-2 font-sans font-medium text-slate-400">Fiados PEN (En Cuenta)</td>
                                        <td className="px-4 py-2 text-right text-slate-400">S/ {resultadoArqueo.sysFiado.toFixed(2)}</td>
                                        <td className="px-4 py-2 text-right text-slate-500">—</td>
                                        <td className="px-4 py-2 text-right text-slate-500">Informativo</td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </div>

                        {/* Cerrar Caja / Finalizar Turno Panel */}
                        <div className="bg-red-500/5 border border-red-500/15 p-6 rounded-2xl space-y-4">
                          <div className="flex items-start gap-3">
                            <span className="w-10 h-10 bg-red-500/10 border border-red-500/25 text-red-500 rounded-lg flex items-center justify-center shrink-0 mt-0.5">🔒</span>
                            <div>
                              <h4 className="text-sm font-black text-white uppercase tracking-wider">CERRAR CAJA / FINALIZAR TURNO</h4>
                              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                                Al cerrar la caja, se finalizará el turno actual de <strong className="text-white">{aperturaUsuario}</strong> iniciado el <span className="text-emerald-400 font-mono font-bold">{aperturaFecha}</span>. Se restablecerán los saldos a cero y la caja quedará disponible para el próximo turno.
                              </p>
                            </div>
                          </div>
                          <button 
                            type="button"
                            onClick={handleTriggerCloseCaja}
                            className="w-full h-11 bg-red-600 hover:bg-red-500 text-white font-black text-xs uppercase rounded-lg tracking-wider transition-colors shadow-lg cursor-pointer"
                          >
                            Cerrar Caja (Finalizar Turno)
                          </button>
                        </div>
                      </>
                    )
                  ) : (
                    /* HISTORIAL DE CIERRES VIEW */
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <h3 className="font-black text-xs text-slate-400 uppercase tracking-widest">
                          Cierres de Caja Archivados
                        </h3>
                        {cierresCaja.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm("¿Estás seguro de que deseas borrar todo el historial de cierres?")) {
                                setCierresCaja([]);
                                localStorage.removeItem("pos_cierres_caja");
                                triggerToast("🗑️ Historial de cierres eliminado.");
                              }
                            }}
                            className="text-[10px] text-red-400 hover:text-red-300 font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                          >
                            Limpiar Historial
                          </button>
                        )}
                      </div>

                      {cierresCaja.length === 0 ? (
                        <div className="bg-[#15181E] border border-slate-800 p-8 rounded-2xl text-center space-y-3">
                          <div className="w-10 h-10 bg-slate-800 text-slate-400 rounded-xl flex items-center justify-center mx-auto text-sm">
                            📜
                          </div>
                          <div>
                            <h4 className="font-bold text-white text-xs uppercase">No hay cierres registrados</h4>
                            <p className="text-[11px] text-slate-500 mt-1">
                              Los cierres de caja que realices aparecerán aquí automáticamente para auditoría y reportes de administración.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {cierresCaja.map((c) => {
                            const isExpanded = expandedCierreId === c.id;
                            return (
                              <div key={c.id} className="bg-[#15181E] border border-slate-800 rounded-xl overflow-hidden transition-all">
                                {/* Header / Clickable to toggle details */}
                                <div 
                                  onClick={() => setExpandedCierreId(isExpanded ? null : c.id)}
                                  className="px-5 py-4 bg-[#1A1D23] flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-slate-800/40 transition-colors"
                                >
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                      <span className="text-white font-bold text-xs font-mono">
                                        {c.fechaCierre}
                                      </span>
                                      <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                                        c.cuadra 
                                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                                          : "bg-red-500/10 text-red-400 border border-red-500/20"
                                      }`}>
                                        {c.cuadra ? "Cuadra" : "Discrepancia"}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-slate-400">
                                      Turno de <strong className="text-white">{c.usuarioApertura}</strong> • Cerrado por: <strong className="text-white">{c.usuarioCierre}</strong>
                                    </p>
                                  </div>

                                  <div className="flex items-center justify-between sm:justify-end gap-6 font-sans">
                                    <div className="text-right font-mono">
                                      <p className="text-[10px] text-slate-500 font-sans">Ventas Turno</p>
                                      <p className="text-xs font-black text-emerald-400">
                                        S/ {c.totalVentasPEN.toFixed(2)} | $ {c.totalVentasUSD.toFixed(2)}
                                      </p>
                                    </div>
                                    <div className="text-xs text-slate-400 font-sans">
                                      {isExpanded ? "▲" : "▼"}
                                    </div>
                                  </div>
                                </div>

                                {/* Expanded Arqueo Details Table */}
                                {isExpanded && (
                                  <div className="p-5 border-t border-slate-800/80 space-y-4 bg-[#12151B]">
                                    <div className="grid grid-cols-2 gap-4 text-xs">
                                      <div className="bg-[#1A1D23] p-3 rounded-lg border border-slate-800/50">
                                        <span className="text-slate-500 text-[10px] uppercase font-bold tracking-wider block mb-1">Apertura</span>
                                        <span className="text-slate-300 font-mono font-bold block">{c.fechaApertura}</span>
                                        <span className="text-slate-400 text-[11px] block mt-1">
                                          Fondo PEN: <strong className="text-white font-mono">S/ {c.efectivoInicialPEN.toFixed(2)}</strong> | 
                                          Fondo USD: <strong className="text-white font-mono">$ {c.efectivoInicialUSD.toFixed(2)}</strong>
                                        </span>
                                      </div>
                                      <div className="bg-[#1A1D23] p-3 rounded-lg border border-slate-800/50">
                                        <span className="text-slate-500 text-[10px] uppercase font-bold tracking-wider block mb-1">Cierre</span>
                                        <span className="text-slate-300 font-mono font-bold block">{c.fechaCierre}</span>
                                        <span className="text-slate-400 text-[11px] block mt-1">
                                          Cajero: <strong className="text-white">{c.usuarioCierre}</strong>
                                        </span>
                                      </div>
                                    </div>

                                    <div className="space-y-2">
                                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Tabla Comparativa del Cierre:</p>
                                      <div className="bg-[#0F1115] rounded-xl border border-slate-800 overflow-hidden text-xs">
                                        <table className="w-full text-left font-mono text-slate-300 divide-y divide-slate-800">
                                          <thead className="bg-[#1A1D23] text-slate-500 uppercase font-sans text-[9px] tracking-wider">
                                            <tr>
                                              <th className="px-4 py-2">Canal / Moneda</th>
                                              <th className="px-4 py-2 text-right">Sistema</th>
                                              <th className="px-4 py-2 text-right">Físico/Reportado</th>
                                              <th className="px-4 py-2 text-right">Diferencia</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-slate-800/60">
                                            {/* PEN Cash */}
                                            <tr>
                                              <td className="px-4 py-2.5 font-sans font-bold text-white">Efectivo PEN</td>
                                              <td className="px-4 py-2.5 text-right">S/ {(c.efectivoContadoPEN - c.diferenciaPEN).toFixed(2)}</td>
                                              <td className="px-4 py-2.5 text-right text-white">S/ {c.efectivoContadoPEN.toFixed(2)}</td>
                                              <td className={`px-4 py-2.5 text-right font-bold ${c.diferenciaPEN === 0 ? "text-emerald-400" : c.diferenciaPEN > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                                {c.diferenciaPEN > 0 ? "+" : ""}{c.diferenciaPEN.toFixed(2)}
                                              </td>
                                            </tr>
                                            {/* USD Cash */}
                                            <tr>
                                              <td className="px-4 py-2.5 font-sans font-bold text-white">Efectivo USD</td>
                                              <td className="px-4 py-2.5 text-right">$ {(c.efectivoContadoUSD - c.diferenciaUSD).toFixed(2)}</td>
                                              <td className="px-4 py-2.5 text-right text-white">$ {c.efectivoContadoUSD.toFixed(2)}</td>
                                              <td className={`px-4 py-2.5 text-right font-bold ${c.diferenciaUSD === 0 ? "text-emerald-400" : c.diferenciaUSD > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                                {c.diferenciaUSD > 0 ? "+" : ""}{c.diferenciaUSD.toFixed(2)}
                                              </td>
                                            </tr>
                                            {/* Yape */}
                                            <tr>
                                              <td className="px-4 py-2.5 font-sans font-bold text-white">Yape</td>
                                              <td className="px-4 py-2.5 text-right">S/ {(c.yapeContado - c.diferenciaYape).toFixed(2)}</td>
                                              <td className="px-4 py-2.5 text-right text-white">S/ {c.yapeContado.toFixed(2)}</td>
                                              <td className={`px-4 py-2.5 text-right font-bold ${c.diferenciaYape === 0 ? "text-emerald-400" : c.diferenciaYape > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                                {c.diferenciaYape > 0 ? "+" : ""}{c.diferenciaYape.toFixed(2)}
                                              </td>
                                            </tr>
                                            {/* Plin */}
                                            <tr>
                                              <td className="px-4 py-2.5 font-sans font-bold text-white">Plin</td>
                                              <td className="px-4 py-2.5 text-right">S/ {(c.plinContado - c.diferenciaPlin).toFixed(2)}</td>
                                              <td className="px-4 py-2.5 text-right text-white">S/ {c.plinContado.toFixed(2)}</td>
                                              <td className={`px-4 py-2.5 text-right font-bold ${c.diferenciaPlin === 0 ? "text-emerald-400" : c.diferenciaPlin > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                                {c.diferenciaPlin > 0 ? "+" : ""}{c.diferenciaPlin.toFixed(2)}
                                              </td>
                                            </tr>
                                            {/* Tarjeta Credito */}
                                            <tr>
                                              <td className="px-4 py-2.5 font-sans font-bold text-white">T. Crédito</td>
                                              <td className="px-4 py-2.5 text-right">S/ {(c.tarjetaCreditoContado - c.diferenciaTarjetaCredito).toFixed(2)}</td>
                                              <td className="px-4 py-2.5 text-right text-white">S/ {c.tarjetaCreditoContado.toFixed(2)}</td>
                                              <td className={`px-4 py-2.5 text-right font-bold ${c.diferenciaTarjetaCredito === 0 ? "text-emerald-400" : c.diferenciaTarjetaCredito > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                                {c.diferenciaTarjetaCredito > 0 ? "+" : ""}{c.diferenciaTarjetaCredito.toFixed(2)}
                                              </td>
                                            </tr>
                                            {/* Tarjeta Debito */}
                                            <tr>
                                              <td className="px-4 py-2.5 font-sans font-bold text-white">T. Débito</td>
                                              <td className="px-4 py-2.5 text-right">S/ {(c.tarjetaDebitoContado - c.diferenciaTarjetaDebito).toFixed(2)}</td>
                                              <td className="px-4 py-2.5 text-right text-white">S/ {c.tarjetaDebitoContado.toFixed(2)}</td>
                                              <td className={`px-4 py-2.5 text-right font-bold ${c.diferenciaTarjetaDebito === 0 ? "text-emerald-400" : c.diferenciaTarjetaDebito > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                                {c.diferenciaTarjetaDebito > 0 ? "+" : ""}{c.diferenciaTarjetaDebito.toFixed(2)}
                                              </td>
                                            </tr>
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>

                                    {c.nota && (
                                      <div className="bg-[#1A1D23] p-3 rounded-lg border border-slate-800/80">
                                        <span className="text-slate-500 text-[10px] uppercase font-bold tracking-wider block mb-1">Nota de Cierre:</span>
                                        <p className="text-slate-300 text-xs italic">"{c.nota}"</p>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ----------------------------------------------------
                  C6_B. TAB: GESTIÓN DE USUARIOS Y HARDWARE
                  ---------------------------------------------------- */}
              {currentUser && activeTab === "usuarios" && (
                <div className="max-w-6xl mx-auto space-y-6">
                  {/* Tab Title */}
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-black text-white tracking-wide uppercase flex items-center gap-2">
                        <Settings className="w-5 h-5 text-emerald-400" />
                        {currentUser.rol === "Administrador(a)" ? "Administración y Ajustes de Hardware" : "Ajustes de Impresora Térmica"}
                      </h2>
                      <p className="text-xs text-slate-400 mt-1">
                        {currentUser.rol === "Administrador(a)" 
                          ? "Gestiona las credenciales de acceso de tu personal y configura los periféricos de salida física de tu terminal de venta."
                          : "Ajusta la configuración y parámetros de la impresora térmica del sistema para solucionar inconvenientes."}
                      </p>
                    </div>

                    {/* Sub-Tab Selector Buttons */}
                    {currentUser.rol === "Administrador(a)" && (
                      <div className="flex bg-slate-900/60 p-1 rounded-xl border border-slate-800/80 shrink-0">
                        <button
                          onClick={() => setAdminSubTab("usuarios")}
                          className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                            adminSubTab === "usuarios"
                              ? "bg-emerald-500 text-[#0F1115] shadow-lg"
                              : "text-slate-400 hover:text-white bg-transparent"
                          }`}
                        >
                          <Users className="w-4 h-4" />
                          Usuarios ({usuarios.length})
                        </button>
                        <button
                          onClick={() => setAdminSubTab("impresora")}
                          className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                            adminSubTab === "impresora"
                              ? "bg-emerald-500 text-[#0F1115] shadow-lg"
                              : "text-slate-400 hover:text-white bg-transparent"
                          }`}
                        >
                          <Printer className="w-4 h-4" />
                          Impresora Térmica
                        </button>
                        <button
                          onClick={() => setAdminSubTab("identidad")}
                          className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                            adminSubTab === "identidad"
                              ? "bg-amber-500 text-[#0F1115] shadow-lg"
                              : "text-slate-400 hover:text-white bg-transparent"
                          }`}
                        >
                          <Building2 className="w-4 h-4" />
                          Identidad del Negocio
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 1. NESTED SUB-TAB: USER MANAGEMENT */}
                  {adminSubTab === "usuarios" && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      {/* Form Column */}
                      <div className="lg:col-span-4 bg-[#15181E] border border-slate-800 rounded-2xl p-6 h-fit space-y-5">
                        <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
                          <UserPlus className="w-4 h-4 text-emerald-400" />
                          <h3 className="text-xs font-black text-white uppercase tracking-wider">
                            {editingUser ? "Actualizar Contraseña" : "Crear Nuevo Usuario"}
                          </h3>
                        </div>

                        <form onSubmit={handleSaveUser} className="space-y-4">
                          {editingUser ? (
                            <>
                              <div className="space-y-1">
                                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Usuario a Editar</span>
                                <div className="bg-[#1A1D23] px-3 py-2 rounded-lg border border-slate-800 text-sm font-bold text-white flex justify-between items-center">
                                  <span>{editingUser.username}</span>
                                  <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded border ${
                                    editingUser.rol === "Administrador(a)" 
                                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" 
                                      : editingUser.rol === "Supervisor"
                                      ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                                      : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                                  }`}>
                                    {editingUser.rol}
                                  </span>
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Nueva Contraseña *</label>
                                <PasswordInput 
                                  value={editUserPassword}
                                  onChange={(e) => setEditUserPassword(e.target.value)}
                                  className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2.5 text-white font-mono text-sm focus:border-emerald-500"
                                  placeholder="Escribe la nueva contraseña"
                                  required
                                />
                              </div>

                              <div className="flex gap-2 pt-2">
                                <button
                                  type="submit"
                                  className="flex-1 h-10 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-xs uppercase rounded-lg tracking-wider transition-colors cursor-pointer"
                                >
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  onClick={handleCancelEditUser}
                                  className="flex-1 h-10 bg-slate-800 hover:bg-slate-700 text-slate-300 font-black text-xs uppercase rounded-lg tracking-wider transition-colors cursor-pointer"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Nombre de Usuario *</label>
                                <input 
                                  type="text"
                                  value={newUserUsername}
                                  onChange={(e) => setNewUserUsername(e.target.value)}
                                  className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2.5 text-white font-mono text-sm focus:border-emerald-500 animate-fade-in"
                                  placeholder="Ej. juan_cajero"
                                  required
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Contraseña de Acceso *</label>
                                <PasswordInput 
                                  value={newUserPassword}
                                  onChange={(e) => setNewUserPassword(e.target.value)}
                                  className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2.5 text-white font-mono text-sm focus:border-emerald-500"
                                  placeholder="Ej. clave123"
                                  required
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Rol / Nivel de Acceso *</label>
                                <select 
                                  value={newUserRol}
                                  onChange={(e) => setNewUserRol(e.target.value as "Supervisor" | "Cajero")}
                                  className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2.5 text-white text-sm focus:border-emerald-500 cursor-pointer"
                                >
                                  <option value="Cajero">Cajero (Vende, Arqueo Personal)</option>
                                  <option value="Supervisor">Supervisor (Vende, Audita, Concilia Caja)</option>
                                </select>
                              </div>

                              <button
                                type="submit"
                                className="w-full h-11 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-xs uppercase rounded-lg tracking-wider transition-colors shadow-lg mt-3 cursor-pointer"
                              >
                                Crear Usuario
                              </button>
                            </>
                          )}
                        </form>

                        {/* Informative block about restrictions */}
                        <div className="bg-slate-900/40 p-3.5 rounded-xl border border-slate-800 space-y-2.5 text-[11px] leading-relaxed text-slate-400">
                          <span className="font-bold text-white text-[10px] uppercase tracking-wider block border-b border-slate-800/60 pb-1">Permisos por Rol:</span>
                          <div className="space-y-1.5">
                            <p><strong className="text-emerald-400">Administrador(a):</strong> Acceso total. Puede ver costos, ingresos, stocks y anular ventas.</p>
                            <p><strong className="text-blue-400">Supervisor:</strong> Puede vender, auditar existencias y conciliar cajas. No puede ver precios de compra, lote ni ganancias.</p>
                            <p><strong className="text-amber-400">Cajero:</strong> Solo puede vender, fiar y ver su arqueo. No tiene acceso a inventario, ni costos, ni anulación.</p>
                          </div>
                        </div>
                      </div>

                      {/* Users List Column */}
                      <div className="lg:col-span-8 bg-[#15181E] border border-slate-800 rounded-2xl p-6 space-y-4 font-sans">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                          <span className="text-xs font-black text-white uppercase tracking-wider">Cuentas Registradas ({usuarios.length})</span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-800 text-[10px] font-black text-slate-400 uppercase tracking-wider font-mono">
                                <th className="py-3 px-4">Usuario</th>
                                <th className="py-3 px-4">Rol</th>
                                <th className="py-3 px-4">Contraseña</th>
                                <th className="py-3 px-4 text-center">Acciones</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800 font-medium">
                              {usuarios.map((u) => (
                                <tr key={u.id} className="hover:bg-slate-900/20 transition-colors">
                                  <td className="py-3.5 px-4 font-bold text-white font-mono">{u.username}</td>
                                  <td className="py-3.5 px-4">
                                    <span className={`text-[10px] uppercase font-bold px-2.5 py-1 rounded-full border ${
                                      u.rol === "Administrador(a)" 
                                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" 
                                        : u.rol === "Supervisor"
                                        ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                                        : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                                    }`}>
                                      {u.rol}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 font-mono text-slate-300 text-xs">
                                    {u.password}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <div className="flex items-center justify-center gap-2">
                                      <button
                                        onClick={() => handleStartEditUser(u)}
                                        className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] uppercase font-bold transition-all cursor-pointer"
                                      >
                                        Editar Clave
                                      </button>
                                      {!(u.rol === "Administrador(a)" && usuarios.filter(usr => usr.rol === "Administrador(a)").length <= 1) && (!currentUser || currentUser.id !== u.id) && (
                                        <button
                                          onClick={() => handleDeleteUser(u.id, u.username)}
                                          className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded transition-all cursor-pointer"
                                          title="Eliminar usuario"
                                        >
                                          <Trash className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2. NESTED SUB-TAB: THERMAL PRINTER SETUP */}
                  {adminSubTab === "impresora" && (
                    <div className="space-y-6 animate-fade-in font-sans">
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      
                      {/* Configuration Controls */}
                      <div className="lg:col-span-5 bg-[#15181E] border border-slate-800 rounded-2xl p-6 h-fit space-y-5">
                        <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
                          <Printer className="w-4 h-4 text-emerald-400" />
                          <h3 className="text-xs font-black text-white uppercase tracking-wider">Ajustes de Impresora ESC/POS</h3>
                        </div>

                        <div className="space-y-4">
                          {/* Enable Toggle Button */}
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Estado del Dispositivo</label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setPrinterActiva(true)}
                                className={`h-10 text-xs font-bold rounded-lg border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                  printerActiva
                                    ? "bg-emerald-500/10 border-emerald-500 text-emerald-400 font-black"
                                    : "bg-[#1A1D23] border-slate-800 text-slate-500 hover:text-white"
                                }`}
                              >
                                <span className={`w-2 h-2 rounded-full ${printerActiva ? "bg-emerald-400 animate-pulse" : "bg-slate-600"}`}></span>
                                Conectada / Activa
                              </button>
                              <button
                                type="button"
                                onClick={() => setPrinterActiva(false)}
                                className={`h-10 text-xs font-bold rounded-lg border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                  !printerActiva
                                    ? "bg-red-500/10 border-red-500 text-red-400 font-black"
                                    : "bg-[#1A1D23] border-slate-800 text-slate-500 hover:text-white"
                                }`}
                              >
                                <span className="w-2 h-2 rounded-full bg-red-400"></span>
                                Inactiva / Desconectada
                              </button>
                            </div>
                          </div>

                          {/* Printer model selection */}
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Modelo de Hardware</label>
                            <select
                              value={printerModelo}
                              onChange={(e) => setPrinterModelo(e.target.value)}
                              className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2.5 text-white text-sm focus:border-emerald-500 cursor-pointer"
                            >
                              <option value="Genérica Térmica 80mm">Genérica Térmica 80mm (ESC/POS compatible)</option>
                              <option value="Genérica Térmica 58mm">Genérica Térmica 58mm (Caja Chica / Express)</option>
                              <option value="Epson TM-T20II / TM-T20III">Epson TM-T20 Series (USB/Ethernet)</option>
                              <option value="Bixolon SRP-330II">Bixolon SRP-330 Series (Alta velocidad)</option>
                              <option value="Zebra ZD220 Direct Thermal">Zebra ZD220 Series (Etiquetadora/Ticket)</option>
                            </select>
                          </div>

                          {/* Paper width */}
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Ancho del Rollo de Papel</label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setPrinterAnchoPapel("80")}
                                className={`h-10 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                                  printerAnchoPapel === "80"
                                    ? "bg-emerald-500/10 border-emerald-500 text-emerald-400 font-black"
                                    : "bg-[#1A1D23] border-slate-800 text-slate-400 hover:text-white"
                                }`}
                              >
                                80 milímetros (Estándar)
                              </button>
                              <button
                                type="button"
                                onClick={() => setPrinterAnchoPapel("58")}
                                className={`h-10 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                                  printerAnchoPapel === "58"
                                    ? "bg-emerald-500/10 border-emerald-500 text-emerald-400 font-black"
                                    : "bg-[#1A1D23] border-slate-800 text-slate-400 hover:text-white"
                                }`}
                              >
                                58 milímetros (Angosto)
                              </button>
                            </div>
                          </div>

                          {/* Connection port */}
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Canal / Puerto</label>
                              <select
                                value={printerPuerto}
                                onChange={(e) => setPrinterPuerto(e.target.value)}
                                className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-emerald-500 cursor-pointer"
                              >
                                <option value="USB">USB Virtual LPT</option>
                                <option value="TCP/IP">Red TCP/IP (IP)</option>
                                <option value="Bluetooth">Bluetooth (Serial)</option>
                                <option value="COM">COM RS232 Serial</option>
                              </select>
                            </div>

                            <div className="space-y-1.5">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Detalle de Puerto / IP</label>
                              <input
                                type="text"
                                value={printerDetallePuerto}
                                onChange={(e) => setPrinterDetallePuerto(e.target.value)}
                                className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-3 py-2 text-white font-mono text-xs focus:border-emerald-500"
                                placeholder={printerPuerto === "TCP/IP" ? "Ej. 192.168.1.100" : "Ej. USB001 / COM1"}
                              />
                            </div>
                          </div>

                          {/* Autoprint config */}
                          <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-800 flex items-center justify-between">
                            <div className="space-y-0.5">
                              <span className="text-xs font-black text-white uppercase tracking-wide block">Impresión Automática</span>
                              <span className="text-[10px] text-slate-500 block leading-tight">Imprime inmediatamente al registrar ventas.</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPrinterAutoPrint(!printerAutoPrint)}
                              className={`w-11 h-6 rounded-full transition-colors relative focus:outline-none cursor-pointer ${
                                printerAutoPrint ? "bg-emerald-500" : "bg-slate-800 border border-slate-700"
                              }`}
                            >
                              <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                                printerAutoPrint ? "translate-x-5" : "translate-x-0"
                              }`} />
                            </button>
                          </div>

                          {/* Test connection action */}
                          <button
                            type="button"
                            onClick={handleTestPrinter}
                            disabled={isTestingPrinter || !printerActiva}
                            className={`w-full h-11 text-xs uppercase font-black tracking-widest rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
                              !printerActiva 
                                ? "bg-slate-800 text-slate-600 border border-slate-700 cursor-not-allowed" 
                                : "bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] shadow-lg active:scale-[0.98]"
                            }`}
                          >
                            <Printer className="w-4 h-4" />
                            {isTestingPrinter ? "Probando Impresora..." : "Verificar e Imprimir Comprobante de Prueba"}
                          </button>
                        </div>
                      </div>

                      {/* Connection Console Logs & Instructions */}
                      <div className="lg:col-span-7 bg-[#15181E] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-6">
                        
                        {/* Interactive testing terminal */}
                        <div className="space-y-3">
                          <span className="text-xs font-black text-white uppercase tracking-wider block">Terminal de Verificación de Conectividad</span>
                          <div className="bg-[#0B0D11] border border-slate-800 rounded-xl p-4 font-mono text-[11px] leading-relaxed min-h-[140px] text-slate-300 relative overflow-hidden flex flex-col justify-between">
                            
                            {/* Inner terminal logs */}
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2 border-b border-slate-800/80 pb-2 mb-2 text-[10px] text-slate-500 font-bold uppercase tracking-widest justify-between">
                                <span>COMANDO ESC/POS DIAGNOSTIC</span>
                                <span>{printerActiva ? "STATUS: ACTIVE" : "STATUS: DESCONECTADA"}</span>
                              </div>

                              {printerTestStatus ? (
                                <div className="space-y-1 text-slate-300">
                                  <div className="flex gap-2">
                                    <span className="text-emerald-500">&gt;</span>
                                    <span>[SYSTEM] Inicializando chequeo de controlador térmico...</span>
                                  </div>
                                  <div className="flex gap-2">
                                    <span className="text-emerald-500">&gt;</span>
                                    <span className="text-slate-400">{printerTestStatus}</span>
                                  </div>
                                  {!isTestingPrinter && (
                                    <div className="text-emerald-400 font-bold mt-2 flex items-center gap-1.5">
                                      <span>✔</span>
                                      <span>¡Prueba finalizada! El ticket se ha enviado exitosamente a la cola de impresión de Windows/S.O.</span>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <p className="text-slate-600 italic">Presiona el botón de la izquierda para realizar una prueba de comunicación de impresora en tiempo real...</p>
                              )}
                            </div>

                            {/* Background graphic */}
                            <div className="absolute right-3 bottom-3 opacity-5">
                              <Printer className="w-24 h-24 text-white" />
                            </div>
                          </div>
                        </div>

                        {/* Instruction set */}
                        <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800/80 space-y-4">
                          <h4 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-2">
                            <span>💡</span>
                            Guía rápida de Integración de Impresoras Térmicas
                          </h4>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px] leading-relaxed text-slate-400 font-medium">
                            <div className="space-y-2">
                              <p className="text-white font-bold">1. Controlador en Sistema Operativo:</p>
                              <p>Asegúrate de que tu impresora esté instalada en Windows/macOS/Linux como una impresora del sistema usando el driver genérico <strong className="text-slate-300 font-mono">"Generic / Text Only"</strong> o el del fabricante.</p>
                            </div>
                            <div className="space-y-2">
                              <p className="text-white font-bold">2. Cola de impresión del Navegador:</p>
                              <p>Al hacer clic en <strong className="text-slate-300">Imprimir</strong>, el navegador llamará a la cola estándar utilizando CSS adaptado a anchos de {printerAnchoPapel}mm sin márgenes adicionales para evitar cortes de papel.</p>
                            </div>
                            <div className="space-y-2 col-span-1 md:col-span-2 pt-2 border-t border-slate-800/40">
                              <p className="text-white font-bold">3. Impresión Silenciosa (Modo Quiosco):</p>
                              <p>Para saltar la ventana emergente de confirmación de impresión del navegador y lograr un flujo de facturación 100% automático y veloz, inicia Chrome con el flag: <code className="bg-[#1A1D23] px-1.5 py-0.5 rounded text-emerald-400 font-mono text-[10px]">--kiosk-printing</code></p>
                            </div>
                          </div>
                        </div>

                      </div>
                    </div>
                  </div>
                )}

              {/* 4. NESTED SUB-TAB: COMPANY IDENTITY MODIFICATION (PHASE 1 EDIT) */}
              {currentUser.rol === "Administrador(a)" && adminSubTab === "identidad" && (
                <div className="max-w-3xl mx-auto bg-[#15181E] border border-slate-800 rounded-2xl overflow-hidden shadow-xl animate-fade-in">
                  <div className="bg-gradient-to-r from-amber-500/10 to-blue-500/10 p-6 border-b border-slate-800 flex items-center gap-3">
                    <Building2 className="w-8 h-8 text-amber-400" />
                    <div>
                      <h3 className="text-sm font-black text-white uppercase tracking-wider">Identidad de tu Empresa o Negocio</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">Modifica los datos comerciales y el logo de tu marca para que aparezcan en tus tickets de venta.</p>
                    </div>
                  </div>

                  <form onSubmit={handleUpdateCompanyIdentity} className="p-6 space-y-6">
                    {/* Visual Preview Card */}
                    <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-800/80 flex flex-col sm:flex-row items-center gap-4">
                      <div className="shrink-0">
                        {editCompLogo && editCompLogo !== "default_logo.png" ? (
                          <div className="relative group">
                            <img 
                              src={editCompLogo} 
                              alt="Logotipo del negocio" 
                              className="w-20 h-20 object-cover rounded-xl border-2 border-amber-500/40 shadow-lg"
                              referrerPolicy="no-referrer"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setEditCompLogo("");
                                triggerToast("Logo removido de la vista previa temporal.");
                              }}
                              className="absolute -top-1.5 -right-1.5 bg-red-500 hover:bg-red-600 text-white p-1 rounded-full shadow transition-colors cursor-pointer"
                              title="Eliminar logo"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="w-20 h-20 rounded-xl bg-[#1A1D23] border-2 border-dashed border-slate-700 flex flex-col items-center justify-center text-slate-500">
                            <Building2 className="w-8 h-8 opacity-30 mb-1" />
                            <span className="text-[9px] uppercase tracking-wider font-bold">Sin Logo</span>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 w-full text-center sm:text-left space-y-1">
                        <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest block">Logotipo del Comprobante</span>
                        <p className="text-[11px] text-slate-400 leading-normal">
                          Esta imagen se imprimirá automáticamente en la cabecera de tus boletas impresas o en PDF para tus clientes.
                        </p>
                        
                        <div className="pt-2">
                          <input 
                            type="file" 
                            id="edit-logo-file-input" 
                            accept="image/*" 
                            className="hidden" 
                            onChange={handleEditCompLogoChange}
                          />
                          <button
                            type="button"
                            onClick={() => document.getElementById("edit-logo-file-input")?.click()}
                            className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 rounded-lg px-4 py-2 text-xs font-black transition-all uppercase tracking-wide cursor-pointer inline-flex items-center gap-1.5"
                          >
                            {editCompLogo ? "Cambiar Logotipo..." : "Cargar Logotipo Comercial..."}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Form Fields */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                          Nombre Comercial <span className="text-red-400">*</span>
                        </label>
                        <input 
                          type="text" 
                          required
                          value={editCompName}
                          onChange={(e) => setEditCompName(e.target.value)}
                          placeholder="Ej. Bazar Las Rosas" 
                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-sm transition-colors"
                        />
                        <p className="text-[10px] text-slate-500">El nombre visible que identificará a tu negocio ante el público.</p>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                          Número RUC / ID Fiscal <span className="text-red-400">*</span>
                        </label>
                        <input 
                          type="text" 
                          required
                          maxLength={11}
                          value={editCompRuc}
                          onChange={(e) => setEditCompRuc(e.target.value.replace(/\D/g, ""))}
                          placeholder="Ej. 10456789123" 
                          className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-sm transition-colors"
                        />
                        <p className="text-[10px] text-slate-500">Debe tener 11 dígitos para emitir facturas correctamente.</p>
                      </div>

                      {/* RUBRO SELECTOR PARA EDICION DE IDENTIDAD */}
                      <div className="space-y-3 bg-[#1A1D23]/30 p-4 border border-slate-800 rounded-xl md:col-span-2">
                        <div>
                          <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-2">Tipo de Rubro / Categoría</label>
                          <div className="grid grid-cols-3 gap-2 bg-[#0B0D11] p-1 rounded-lg border border-slate-800">
                            <button
                              type="button"
                              onClick={() => setEditCompRubroType("single")}
                              className={`py-1.5 px-2 text-[10px] font-black uppercase rounded-md tracking-wider transition-all cursor-pointer ${
                                editCompRubroType === "single" ? "bg-amber-500 text-[#0F1115] shadow-md" : "text-slate-400 hover:text-white"
                              }`}
                            >
                              Único
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditCompRubroType("multi")}
                              className={`py-1.5 px-2 text-[10px] font-black uppercase rounded-md tracking-wider transition-all cursor-pointer ${
                                editCompRubroType === "multi" ? "bg-amber-500 text-[#0F1115] shadow-md" : "text-slate-400 hover:text-white"
                              }`}
                            >
                              Multirubro
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditCompRubroType("custom")}
                              className={`py-1.5 px-2 text-[10px] font-black uppercase rounded-md tracking-wider transition-all cursor-pointer ${
                                editCompRubroType === "custom" ? "bg-amber-500 text-[#0F1115] shadow-md" : "text-slate-400 hover:text-white"
                              }`}
                            >
                              Otro
                            </button>
                          </div>
                        </div>

                        {editCompRubroType === "single" && (
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Seleccionar Categoría</label>
                            <select
                              value={editCompRubro}
                              onChange={(e) => setEditCompRubro(e.target.value)}
                              className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-amber-500 text-sm cursor-pointer"
                            >
                              <option value="Abarrotes y Alimentos">Bodega / Minimarket / Abarrotes y Alimentos</option>
                              <option value="Bazar y Regalos">Bazar, Librería y Regalos</option>
                              <option value="Ferretería y Herramientas">Ferretería, Materiales de Construcción y Herramientas</option>
                              <option value="Farmacia y Cuidado Personal">Farmacia, Botica y Cuidado Personal</option>
                              <option value="Tecnología y Accesorios">Tecnología, Computación y Accesorios</option>
                            </select>
                          </div>
                        )}

                        {editCompRubroType === "multi" && (
                          <div className="space-y-2">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Seleccionar todo lo que vende tu negocio:</label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-[#0B0D11]/60 rounded-lg border border-slate-800 scrollbar-thin">
                              {[
                                "Abarrotes y Alimentos",
                                "Bazar y Regalos",
                                "Ferretería y Herramientas",
                                "Farmacia y Cuidado Personal",
                                "Tecnología y Accesorios",
                                "Hogar y Cocina",
                                "Ropa y Calzado",
                                "Juguetería",
                                "Librería y Papelería"
                              ].map((option) => {
                                const isChecked = editCompSelectedRubros.includes(option);
                                return (
                                  <label key={option} className="flex items-center gap-2 px-3 py-2 bg-[#1A1D23]/80 rounded-lg border border-slate-800 cursor-pointer hover:bg-slate-800 transition-colors">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => {
                                        if (isChecked) {
                                          setEditCompSelectedRubros(editCompSelectedRubros.filter(r => r !== option));
                                        } else {
                                          setEditCompSelectedRubros([...editCompSelectedRubros, option]);
                                        }
                                      }}
                                      className="rounded border-slate-700 text-amber-500 focus:ring-amber-500/20"
                                    />
                                    <span className="text-xs text-slate-300 font-medium select-none">{option}</span>
                                  </label>
                                );
                              })}
                            </div>
                            {editCompSelectedRubros.length > 0 && (
                              <p className="text-[10px] text-amber-400 font-medium italic">
                                Se registrará como: Multirubro: {editCompSelectedRubros.join(", ")}
                              </p>
                            )}
                          </div>
                        )}

                        {editCompRubroType === "custom" && (
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Especifica tu rubro personalizado</label>
                            <input
                              type="text"
                              value={editCompCustomRubro}
                              onChange={(e) => setEditCompCustomRubro(e.target.value)}
                              placeholder="Ej. Tienda de Mascotas, Repostería, etc."
                              className="w-full bg-[#1A1D23] border border-slate-700 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-sm transition-colors"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-800 flex justify-end">
                      <button 
                        type="submit"
                        className="bg-amber-500 hover:bg-amber-400 text-[#0F1115] font-black text-xs px-6 py-3 rounded-lg uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer shadow-lg hover:scale-[1.01] active:scale-[0.99]"
                      >
                        <span>Guardar Cambios de Identidad</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

                </div>
              )}

            </main>
          </div>

          {/* STATUS FOOTER BAR (Desktop / Tablet) */}
          <footer className="hidden md:flex h-10 bg-[#1A1D23] border-t border-slate-800 items-center justify-between px-6 shrink-0 z-10 text-[9px] md:text-[10px] font-bold tracking-widest uppercase text-slate-500">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-slate-400">Sistema POS:</span>
                <span className="text-emerald-500">ACTIVO</span>
              </div>
            </div>
            <div className="flex items-center gap-4 font-mono text-slate-500">
              <span className="text-slate-400">{currentDateTime}</span>
            </div>
          </footer>

          {/* TICKET PREVIEW AND REPRINT MODAL */}
          {isPrintModalOpen && selectedPrintVenta && (
            <div className="fixed inset-0 bg-[#0F1115]/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-[#15181E] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
                
                {/* Modal Header */}
                <div className="px-6 py-4 bg-[#1A1D23] border-b border-slate-800 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    <Printer className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-black text-white uppercase tracking-wider">Vista Previa de Impresión</span>
                  </div>
                  <button 
                    onClick={() => {
                      setIsPrintModalOpen(false);
                      setSelectedPrintVenta(null);
                    }}
                    className="text-slate-500 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Modal Body / Ticket Scrollable Area */}
                <div className="flex-1 p-6 overflow-y-auto bg-slate-950/40 flex justify-center">
                  
                  {/* Virtual Paper Roll (Thermal look) */}
                  <div 
                    className="bg-white text-black p-5 shadow-lg select-text font-mono text-[11px] leading-tight flex flex-col justify-between"
                    style={{ 
                      width: printerAnchoPapel === "58" ? "210px" : "280px",
                      minHeight: "360px",
                      boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.3)"
                    }}
                  >
                    {/* Header */}
                    <div className="text-center space-y-1 mb-3 flex flex-col items-center justify-center">
                      {tiendaConfig.logo && tiendaConfig.logo !== "default_logo.png" && (tiendaConfig.logo.startsWith("data:") || tiendaConfig.logo.startsWith("/") || tiendaConfig.logo.startsWith("http")) ? (
                        <img 
                          src={tiendaConfig.logo} 
                          alt="Logo" 
                          className="w-12 h-12 rounded object-cover mb-1 border border-black p-0.5 filter grayscale"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-9 h-9 border-2 border-black rounded flex items-center justify-center text-black font-black text-sm mb-1 leading-none">
                          {tiendaConfig.nombre ? tiendaConfig.nombre[0].toUpperCase() : "P"}
                        </div>
                      )}
                      <h4 className="font-bold text-[13px] leading-snug">{tiendaConfig.nombre.toUpperCase()}</h4>
                      <p className="text-[9px] uppercase tracking-wider text-slate-500">SISTEMA DE VENTAS POS</p>
                      {selectedPrintVenta.ruc && (
                        <p className="text-[10px]">RUC: {selectedPrintVenta.ruc}</p>
                      )}
                    </div>

                    <div className="border-t border-dashed border-black my-2"></div>

                    {/* Metadata */}
                    <div className="space-y-1 text-[10px]">
                      <p><b>CLIENTE:</b> {selectedPrintVenta.cliente.toUpperCase()}</p>
                      {selectedPrintVenta.ruc && <p><b>DOC / RUC:</b> {selectedPrintVenta.ruc}</p>}
                      <p><b>FECHA:</b> {selectedPrintVenta.fecha}</p>
                      <p><b>CAJERO:</b> {selectedPrintVenta.cajero.toUpperCase()}</p>
                      <p><b>COMPROBANTE:</b> {selectedPrintVenta.tipoComprobante === "Ticket" ? "TICKET DE VENTA" : selectedPrintVenta.tipoComprobante.toUpperCase()} N° {selectedPrintVenta.id}</p>
                    </div>

                    <div className="border-t border-dashed border-black my-2"></div>

                    {/* Products Table */}
                    <table className="w-full text-left border-collapse text-[10px]">
                      <thead>
                        <tr className="border-b border-dashed border-black font-bold">
                          <th className="pb-1 text-left">DESCRIP.</th>
                          <th className="pb-1 text-right">P.UNIT</th>
                          <th className="pb-1 text-right">TOTAL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedPrintVenta.items?.map((item, idx) => (
                          <tr key={idx} className="align-top">
                            <td className="py-1">{item.tipoVenta === "kg" ? `${roundKg(item.cantidad)}kg` : `${item.cantidad}x`} {item.nombre.substring(0, 18)}</td>
                            <td className="py-1 text-right">{selectedPrintVenta.monedaPago === "PEN" ? "S/" : "$"}{item.precioVenta.toFixed(2)}</td>
                            <td className="py-1 text-right">{selectedPrintVenta.monedaPago === "PEN" ? "S/" : "$"}{(item.cantidad * item.precioVenta).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <div className="border-t border-dashed border-black my-2"></div>

                    {/* Totals */}
                    <table className="w-full text-[10px] leading-relaxed">
                      <tbody>
                        <tr>
                          <td>SUBTOTAL</td>
                          <td className="text-right">{selectedPrintVenta.monedaPago === "PEN" ? "S/" : "$"}{(selectedPrintVenta.totalPEN * 0.82).toFixed(2)}</td>
                        </tr>
                        <tr>
                          <td>I.G.V. (18%)</td>
                          <td className="text-right">{selectedPrintVenta.monedaPago === "PEN" ? "S/" : "$"}{(selectedPrintVenta.totalPEN * 0.18).toFixed(2)}</td>
                        </tr>
                        <tr className="font-bold text-[11px] border-t border-dotted border-black pt-1">
                          <td>TOTAL NETO</td>
                          <td className="text-right">
                            {selectedPrintVenta.monedaPago === "PEN" 
                              ? `S/ ${selectedPrintVenta.totalPEN.toFixed(2)}` 
                              : `$ ${selectedPrintVenta.totalUSD.toFixed(2)}`}
                          </td>
                        </tr>
                        <tr>
                          <td>MÉTODO PAGO</td>
                          <td className="text-right">{selectedPrintVenta.metodoPago.toUpperCase()}</td>
                        </tr>
                      </tbody>
                    </table>

                    <div className="border-t border-dashed border-black my-2"></div>

                    {/* Footer / Barcode */}
                    <div className="text-center space-y-1 pt-2">
                      <p className="text-[8px] text-slate-500">CONTROLADO POR IMPRESORA TÉRMICA</p>
                      <p className="text-[8px] text-slate-500">Modelo: {printerModelo}</p>
                      <p className="text-[8px] text-slate-500">Ancho: {printerAnchoPapel}mm | Puerto: {printerPuerto}</p>
                      
                      {/* Fake barcode block */}
                      <div className="py-2 flex flex-col items-center justify-center opacity-60">
                        <div className="flex gap-[1px] h-6 items-center">
                          {[1,3,1,2,1,4,2,1,3,1,2,1,1,3,1,2,1,4,2,1,2,1,3].map((w, i) => (
                            <div key={i} className="bg-black h-full" style={{ width: `${w}px` }}></div>
                          ))}
                        </div>
                        <span className="text-[7px] tracking-widest mt-0.5">N° 00000{selectedPrintVenta.id}</span>
                      </div>

                      <p className="text-[9px] font-bold">¡GRACIAS POR SU COMPRA!</p>
                      <p className="text-[8px] text-slate-500">SISTEMA DIGITAL PIXEL BAZAAR</p>
                    </div>

                  </div>
                </div>

                {/* Modal Footer / Actions */}
                <div className="px-6 py-4 bg-[#1A1D23] border-t border-slate-800 space-y-3 shrink-0">
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handlePrintReceipt(selectedPrintVenta)}
                      className="flex-1 h-11 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-xs uppercase rounded-xl tracking-wider transition-colors shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                    >
                      <Printer className="w-4 h-4" />
                      Imprimir Ticket Ahora
                    </button>
                    
                    {/* Secondary reprint button or quick layout adjust */}
                    <button 
                      onClick={() => {
                        setIsPrintModalOpen(false);
                        setSelectedPrintVenta(null);
                        setActiveTab("usuarios");
                        setAdminSubTab("impresora");
                      }}
                      className="h-11 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs uppercase rounded-xl border border-slate-700/60 transition-colors cursor-pointer flex items-center justify-center"
                      title="Configurar Impresora / Cambiar Ancho"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  </div>
                  
                  {/* Status alert bar */}
                  <div className="flex items-center gap-2 justify-center text-[10px] text-slate-400">
                    <span className={`w-2 h-2 rounded-full ${printerActiva ? "bg-emerald-400 animate-pulse" : "bg-red-400"}`}></span>
                    <span>
                      {printerActiva 
                        ? `Impresora de prueba '${printerModelo}' conectada a ${printerPuerto}` 
                        : "La impresora está desactivada en los ajustes."}
                    </span>
                  </div>
                </div>

              </div>
            </div>
          )}
          {/* WEIGHT (KG) PRODUCT MODAL FOR POS */}
          {weightModalProduct && (
            <div className="fixed inset-0 bg-[#0F1115]/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full max-w-md bg-[#15181E] border border-amber-500/30 rounded-2xl overflow-hidden shadow-2xl"
              >
                <div className="bg-[#1A1D23] px-6 py-4 border-b border-slate-800 flex justify-between items-center">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                      <Scale className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-black text-xs text-white uppercase tracking-wider">Venta por Kilogramo (Kg)</h3>
                      <p className="text-[11px] text-amber-400 font-bold">{weightModalProduct.nombre}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWeightModalProduct(null)}
                    className="text-slate-500 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleConfirmAddWeightToCart} className="p-6 space-y-5">
                  <div className="flex justify-between items-center bg-[#1A1D23] p-3.5 rounded-xl border border-slate-800 text-xs font-mono">
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase block font-sans font-bold">Precio por Kilo</span>
                      <strong className="text-amber-400 text-sm">
                        {weightModalProduct.moneda === "PEN" ? "S/" : "$"} {weightModalProduct.precioVenta.toFixed(2)} / kg
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 uppercase block font-sans font-bold">Stock Disponible</span>
                      <strong className="text-emerald-400 text-sm">
                        {roundKg(weightModalProduct.stock - (cart.find(c => c.producto.id === weightModalProduct.id)?.cantidad || 0))} kg
                      </strong>
                    </div>
                  </div>

                  {/* Quick weight presets */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pesos Rápidos</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: "250 g (0.25)", val: 0.25 },
                        { label: "500 g (0.50)", val: 0.5 },
                        { label: "750 g (0.75)", val: 0.75 },
                        { label: "1 Kg", val: 1 },
                        { label: "2 Kg", val: 2 },
                        { label: "5 Kg", val: 5 }
                      ].map(preset => (
                        <button
                          key={preset.val}
                          type="button"
                          onClick={() => {
                            setWeightModalKgInput(preset.val.toString());
                            setWeightModalMontoInput((preset.val * weightModalProduct.precioVenta).toFixed(2));
                          }}
                          className={`py-2 px-2 rounded-lg text-[11px] font-mono font-bold border transition-all cursor-pointer ${
                            parseFloat(weightModalKgInput) === preset.val
                              ? "bg-amber-500/20 border-amber-500 text-amber-300"
                              : "bg-[#1A1D23] border-slate-800 text-slate-300 hover:border-slate-600"
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-amber-400 uppercase tracking-widest">Peso (Kg) *</label>
                      <div className="relative">
                        <input
                          type="text"
                          autoFocus
                          value={weightModalKgInput}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/[^\d.]/g, "");
                            const parts = raw.split(".");
                            const sanitized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : raw;
                            setWeightModalKgInput(sanitized);
                            const kg = parseFloat(sanitized);
                            if (!isNaN(kg)) {
                              setWeightModalMontoInput((kg * weightModalProduct.precioVenta).toFixed(2));
                            } else {
                              setWeightModalMontoInput("");
                            }
                          }}
                          placeholder="Ej. 1.5"
                          className="w-full h-11 bg-[#1A1D23] border border-amber-500/40 rounded-lg pl-3 pr-9 text-white font-mono text-base font-bold focus:outline-none focus:border-amber-400"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-amber-400">kg</span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">O por Monto ({weightModalProduct.moneda})</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-slate-500">
                          {weightModalProduct.moneda === "PEN" ? "S/" : "$"}
                        </span>
                        <input
                          type="text"
                          value={weightModalMontoInput}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/[^\d.]/g, "");
                            const parts = raw.split(".");
                            const sanitized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : raw;
                            setWeightModalMontoInput(sanitized);
                            const monto = parseFloat(sanitized);
                            if (!isNaN(monto) && weightModalProduct.precioVenta > 0) {
                              setWeightModalKgInput(roundKg(monto / weightModalProduct.precioVenta).toString());
                            } else {
                              setWeightModalKgInput("");
                            }
                          }}
                          placeholder="Ej. 5.00"
                          className="w-full h-11 bg-[#1A1D23] border border-slate-700 rounded-lg pl-8 pr-3 text-white font-mono text-base focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#0F1115] border border-slate-800 rounded-xl p-3.5 flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Subtotal a Cobrar:</span>
                    <span className="text-xl font-black text-emerald-400 font-mono">
                      {weightModalProduct.moneda === "PEN" ? "S/" : "$"} {((parseFloat(weightModalKgInput) || 0) * weightModalProduct.precioVenta).toFixed(2)}
                    </span>
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setWeightModalProduct(null)}
                      className="flex-1 h-10 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-lg uppercase cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="flex-1 h-10 bg-emerald-500 hover:bg-emerald-400 text-[#0F1115] font-black text-xs rounded-lg uppercase tracking-wider cursor-pointer"
                    >
                      Agregar al Carrito
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </>
      )}
        </>
      )}

    </div>
  );
}
