using System;
using System.Collections.Generic;
using Avalonia.Controls;
using Avalonia.Interactivity;
using Avalonia.Input;
using Avalonia.Media;

namespace ProyectoPos
{
    public partial class MainWindow : Window
    {
        private readonly PosController _posController;
        private Usuario? _usuarioSesion;
        private List<DetalleCarrito> _carrito = new();
        private List<Producto> _productosBusqueda = new();

        public MainWindow()
        {
            InitializeComponent();
            _posController = new PosController();
            
            // Inicializar base de datos
            DatabaseContext.InitializeDatabase();

            // Evaluar Onboarding o Login
            ChequearEstadoSistema();
        }

        private void ChequearEstadoSistema()
        {
            bool completado = _posController.IsOnboardingCompleted();
            if (!completado)
            {
                PanelOnboarding.IsVisible = true;
                PanelLogin.IsVisible = false;
                PanelVentas.IsVisible = false;
            }
            else
            {
                PanelOnboarding.IsVisible = false;
                PanelLogin.IsVisible = true;
                PanelVentas.IsVisible = false;
            }
        }

        // Clic Onboarding (Paso 1, 2 y 3)
        private void OnCompletarOnboardingClick(object sender, RoutedEventArgs e)
        {
            string tienda = TxtOnboardingTienda.Text ?? "";
            string logo = TxtOnboardingLogo.Text ?? "";
            string adminUser = TxtOnboardingAdminUser.Text ?? "";
            string adminPass = TxtOnboardingAdminPass.Text ?? "";

            if (string.IsNullOrWhiteSpace(tienda) || string.IsNullOrWhiteSpace(adminUser) || string.IsNullOrWhiteSpace(adminPass))
            {
                // Simple feedback si falta algún dato primordial
                return;
            }

            var productosPrueba = new List<Producto>();
            if (ChkCargarProductosPrueba.IsChecked == true)
            {
                productosPrueba.Add(new Producto { Nombre = "Galletas Oreo Original 126g", Descripcion = "Snacks", Stock = 42, StockMinimo = 5, PrecioCompra = 3.00, PrecioVenta = 4.50, CodigoBarras = "775012345", Moneda = "PEN" });
                productosPrueba.Add(new Producto { Nombre = "Galletas Soda Field Pack x6", Descripcion = "Básicos", Stock = 110, StockMinimo = 10, PrecioCompra = 2.10, PrecioVenta = 3.20, CodigoBarras = "775098765", Moneda = "PEN" });
                productosPrueba.Add(new Producto { Nombre = "Inca Kola 500ml NR", Descripcion = "Bebidas", Stock = 50, StockMinimo = 10, PrecioCompra = 2.50, PrecioVenta = 3.50, CodigoBarras = "775054321", Moneda = "PEN" });
            }

            _posController.CompleteOnboarding(tienda, logo, adminUser, adminPass, productosPrueba);
            
            // Actualizar interfaz
            TxtTituloTienda.Text = tienda.ToUpper();
            ChequearEstadoSistema();
        }

        // Clic Login
        private void OnLoginClick(object sender, RoutedEventArgs e)
        {
            string user = TxtLoginUser.Text ?? "";
            string pass = TxtLoginPass.Text ?? "";

            var usuario = _posController.Login(user, pass);
            if (usuario != null)
            {
                _usuarioSesion = usuario;
                TxtUsuarioActivo.Text = usuario.Username;
                TxtRolUsuario.Text = usuario.Rol.ToUpper();
                TxtLoginError.IsVisible = false;

                // Cambiar a vista de Ventas
                PanelLogin.IsVisible = false;
                PanelVentas.IsVisible = true;
                CargarProductosDeBusqueda("");
            }
            else
            {
                TxtLoginError.Text = "Credenciales incorrectas.";
                TxtLoginError.IsVisible = true;
            }
        }

        // Cargar productos en la búsqueda
        private void CargarProductosDeBusqueda(string filtro)
        {
            _productosBusqueda = _posController.BuscarProductos(filtro);
            LstProductosBusqueda.ItemsSource = null;
            LstProductosBusqueda.ItemsSource = _productosBusqueda;
        }

        private void OnBusquedaKeyUp(object sender, KeyEventArgs e)
        {
            CargarProductosDeBusqueda(TxtBusqueda.Text ?? "");
        }

        private void OnBuscarClick(object sender, RoutedEventArgs e)
        {
            CargarProductosDeBusqueda(TxtBusqueda.Text ?? "");
        }

        // Agregar al carrito
        public void AgregarProductoAlCarrito(Producto p)
        {
            var item = _carrito.Find(x => x.Producto.Id == p.Id);
            if (item != null)
            {
                if (item.Cantidad < p.Stock)
                {
                    item.Cantidad++;
                }
            }
            else
            {
                _carrito.Add(new DetalleCarrito { Producto = p, Cantidad = 1 });
            }
            ActualizarCarritoUI();
        }

        private void ActualizarCarritoUI()
        {
            PnlItemsCarrito.Children.Clear();
            double totalPEN = 0;
            double totalUSD = 0;

            foreach (var item in _carrito)
            {
                var textBlock = new TextBlock
                {
                    Text = $"{item.Producto.Nombre} x {item.Cantidad} - S/ {item.Subtotal:F2}",
                    Foreground = Brushes.White,
                    FontSize = 12,
                    Margin = new Avalonia.Thickness(0, 4)
                };
                PnlItemsCarrito.Children.Add(textBlock);

                if (item.Producto.Moneda == "PEN")
                {
                    totalPEN += item.Subtotal;
                    totalUSD += item.Subtotal / 3.75;
                }
                else
                {
                    totalUSD += item.Subtotal;
                    totalPEN += item.Subtotal * 3.75;
                }
            }

            TxtTotalCompra.Text = $"S/ {totalPEN:F2}";
            TxtTotalCompraUSD.Text = $"$ {totalUSD:F2}";
        }

        // Abrir Cobro Paso 2
        private void OnAbrirPasoCobroClick(object sender, RoutedEventArgs e)
        {
            if (_carrito.Count == 0) return;
            PanelCobrarPasoDos.IsVisible = true;
        }

        private void OnCerrarCobroPasoDosClick(object sender, RoutedEventArgs e)
        {
            PanelCobrarPasoDos.IsVisible = false;
        }

        private void OnTipoComprobanteChanged(object sender, SelectionChangedEventArgs e)
        {
            if (PnlFacturaCampos == null) return;
            var combo = sender as ComboBox;
            if (combo != null && combo.SelectedIndex == 1) // Factura
            {
                PnlFacturaCampos.IsVisible = true;
            }
            else
            {
                PnlFacturaCampos.IsVisible = false;
            }
        }

        // Completar la venta definitiva
        private void OnCompletarVentaFinalClick(object sender, RoutedEventArgs e)
        {
            if (_usuarioSesion == null) return;

            string tipo = (CboTipoComprobante.SelectedItem as ComboBoxItem)?.Content?.ToString() ?? "Boleta";
            string ruc = TxtRucComprobante.Text ?? "";
            string cliente = TxtClienteComprobante.Text ?? "Cliente General";
            string metodo = (CboMetodoPago.SelectedItem as ComboBoxItem)?.Content?.ToString() ?? "Efectivo";

            try
            {
                int ventaId = _posController.RegistrarVenta(tipo, ruc, cliente, metodo, _usuarioSesion.Username, _carrito);
                
                // Venta exitosa: limpiar carrito e interfaz
                _carrito.Clear();
                ActualizarCarritoUI();
                PanelCobrarPasoDos.IsVisible = false;
                CargarProductosDeBusqueda("");

                // Actualizar caja global visible
                ActualizarCajaGlobal();
            }
            catch (Exception ex)
            {
                // Mostrar alerta o error en producción
                Console.WriteLine($"Error de registro: {ex.Message}");
            }
        }

        private void ActualizarCajaGlobal()
        {
            var arqueo = _posController.GenerarArqueoDiario(0, 0);
            TxtCajaGlobal.Text = $"S/ {arqueo.TotalSistemaEfectivoPEN:F2} | $ {arqueo.TotalSistemaEfectivoUSD:F2}";
        }

        // Gestión de Inventario
        private void OnAbrirInventarioClick(object sender, RoutedEventArgs e)
        {
            if (_usuarioSesion == null || _usuarioSesion.Rol != "Administrador")
            {
                // Requiere rol administrador para ver costos/guardar almacén
                return;
            }
            PanelInventarioAdmin.IsVisible = true;
            PanelVentas.IsVisible = false;
            ActualizarListaInventarioCompleto();
        }

        private void OnVolverAVentasClick(object sender, RoutedEventArgs e)
        {
            PanelInventarioAdmin.IsVisible = false;
            PanelVentas.IsVisible = true;
            CargarProductosDeBusqueda("");
        }

        private void ActualizarListaInventarioCompleto()
        {
            var todos = _posController.BuscarProductos("");
            LstInventarioTotal.ItemsSource = null;
            LstInventarioTotal.ItemsSource = todos;
        }

        private void OnGuardarProductoClick(object sender, RoutedEventArgs e)
        {
            // Código para registrar o actualizar productos en el almacén
            ActualizarListaInventarioCompleto();
        }

        // Arqueo conciliado
        private void OnAbrirArqueoClick(object sender, RoutedEventArgs e)
        {
            PanelArqueoInteractivos.IsVisible = true;
            PanelVentas.IsVisible = false;
        }

        private void OnVolverAVentasArqueoClick(object sender, RoutedEventArgs e)
        {
            PanelArqueoInteractivos.IsVisible = false;
            PanelVentas.IsVisible = true;
        }

        private void OnConciliarArqueoClick(object sender, RoutedEventArgs e)
        {
            double soles = 0;
            double dolares = 0;
            double.TryParse(TxtArqueoEfectivoPEN.Text, out soles);
            double.TryParse(TxtArqueoEfectivoUSD.Text, out dolares);

            var reporte = _posController.GenerarArqueoDiario(soles, dolares);

            PnlResultadosArqueo.IsVisible = true;
            
            // Visualización por semáforo de colores
            if (reporte.DiferenciaPEN == 0 && reporte.DiferenciaUSD == 0)
            {
                TxtResultadoStatus.Text = "✅ ¡LA CAJA CUADRA PERFECTAMENTE!";
                TxtResultadoStatus.Foreground = Brushes.LimeGreen;
                PnlResultadosArqueo.BorderBrush = Brushes.LimeGreen;
            }
            else
            {
                TxtResultadoStatus.Text = "❌ DISCREPANCIA DETECTADA EN ARQUEO";
                TxtResultadoStatus.Foreground = Brushes.Red;
                PnlResultadosArqueo.BorderBrush = Brushes.Red;
            }

            TxtResultadoDiffPEN.Text = $"S/ {reporte.DiferenciaPEN:F2}";
            TxtResultadoDiffPEN.Foreground = reporte.DiferenciaPEN >= 0 ? Brushes.LimeGreen : Brushes.Red;

            TxtResultadoDiffUSD.Text = $"$ {reporte.DiferenciaUSD:F2}";
            TxtResultadoDiffUSD.Foreground = reporte.DiferenciaUSD >= 0 ? Brushes.LimeGreen : Brushes.Red;

            TxtDesgloseSistema.Text = $"Sistema Efectivo: S/ {reporte.TotalSistemaEfectivoPEN:F2} | $ {reporte.TotalSistemaEfectivoUSD:F2}\n" +
                                      $"Ventas Billetera (Yape/Plin): S/ {reporte.TotalSistemaYapePlin:F2}\n" +
                                      $"Ventas Tarjeta: S/ {reporte.TotalSistemaTarjeta:F2}\n" +
                                      $"Ventas en Fiado (Deuda): S/ {reporte.TotalSistemaFiado:F2}";
        }

        private void OnRealizarRespaldoClick(object sender, RoutedEventArgs e)
        {
            try
            {
                // Intenta simular clonación a ruta externa USB
                DatabaseContext.BackupDatabase("D:\\respaldo_pos_store.db");
            }
            catch (Exception)
            {
                // Si la unidad D:\ no existe (común en PC local), guardar en carpeta local
                DatabaseContext.BackupDatabase("respaldo_pos_store_copia.db");
            }
        }
    }
}
