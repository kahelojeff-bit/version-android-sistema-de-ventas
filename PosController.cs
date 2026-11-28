using System;
using System.Collections.Generic;
using Microsoft.Data.Sqlite;

namespace ProyectoPos
{
    // Modelos de datos
    public class Usuario
    {
        public int Id { get; set; }
        public string Username { get; set; } = "";
        public string Rol { get; set; } = ""; // Administrador, Supervisor, Cajero
    }

    public class Producto
    {
        public int Id { get; set; }
        public string Nombre { get; set; } = "";
        public string Descripcion { get; set; } = "";
        public double Stock { get; set; }
        public double StockMinimo { get; set; }
        public double PrecioCompra { get; set; }
        public double PrecioVenta { get; set; }
        public string CodigoBarras { get; set; } = "";
        public string Moneda { get; set; } = "PEN"; // PEN o USD
    }

    public class DetalleCarrito
    {
        public Producto Producto { get; set; } = new();
        public double Cantidad { get; set; }
        public double PrecioAplicado => Producto.PrecioVenta;
        public double Subtotal => Cantidad * PrecioAplicado;
    }

    public class Venta
    {
        public int Id { get; set; }
        public string TipoComprobante { get; set; } = "Boleta"; // Boleta, Factura
        public string? Ruc { get; set; }
        public string Cliente { get; set; } = "Cliente General";
        public DateTime Fecha { get; set; }
        public double TotalPEN { get; set; }
        public double TotalUSD { get; set; }
        public string MetodoPago { get; set; } = "Efectivo"; // Efectivo, Yape, Plin, Tarjeta, Fiado
        public string Cajero { get; set; } = "";
        public string Estado { get; set; } = "Activa"; // Activa, Anulada
    }

    public class ReporteArqueo
    {
        public double TotalSistemaEfectivoPEN { get; set; }
        public double TotalSistemaEfectivoUSD { get; set; }
        public double TotalSistemaYapePlin { get; set; }
        public double TotalSistemaTarjeta { get; set; }
        public double TotalSistemaFiado { get; set; }
        public double EfectivoRealEntregadoPEN { get; set; }
        public double EfectivoRealEntregadoUSD { get; set; }
        public double DiferenciaPEN => EfectivoRealEntregadoPEN - TotalSistemaEfectivoPEN;
        public double DiferenciaUSD => EfectivoRealEntregadoUSD - TotalSistemaEfectivoUSD;
        public string EstadoCuadrePEN => DiferenciaPEN == 0 ? "CUADRA" : (DiferenciaPEN > 0 ? "SOBRANTE" : "FALTANTE");
        public string EstadoCuadreUSD => DiferenciaUSD == 0 ? "CUADRA" : (DiferenciaUSD > 0 ? "SOBRANTE" : "FALTANTE");
    }

    public class PosController
    {
        // 1. Obtener estado del Onboarding
        public bool IsOnboardingCompleted()
        {
            using (var connection = new SqliteConnection(DatabaseContext.ConnectionString))
            {
                connection.Open();
                string query = "SELECT RegistroCompletado FROM ConfiguracionTienda LIMIT 1;";
                using (var cmd = new SqliteCommand(query, connection))
                {
                    var result = cmd.ExecuteScalar();
                    if (result != null && result != DBNull.Value)
                    {
                        return Convert.ToInt32(result) == 1;
                    }
                }
            }
            return false;
        }

        // 2. Completar Onboarding
        public void CompleteOnboarding(string nombreTienda, string logoRuta, string adminUser, string adminPass, List<Producto> productosPrueba)
        {
            using (var connection = new SqliteConnection(DatabaseContext.ConnectionString))
            {
                connection.Open();
                using (var transaction = connection.BeginTransaction())
                {
                    try
                    {
                        // Guardar configuración
                        string updateConfig = @"
                            UPDATE ConfiguracionTienda 
                            SET NombreTienda = @nombre, LogoRuta = @logo, RegistroCompletado = 1 
                            WHERE Id = 1;";
                        using (var cmd = new SqliteCommand(updateConfig, connection, transaction))
                        {
                            cmd.Parameters.AddWithValue("@nombre", nombreTienda);
                            cmd.Parameters.AddWithValue("@logo", logoRuta);
                            cmd.ExecuteNonQuery();
                        }

                        // Crear Admin
                        string createAdmin = @"
                            INSERT OR REPLACE INTO Usuarios (Username, Password, Rol) 
                            VALUES (@user, @pass, 'Administrador');";
                        using (var cmd = new SqliteCommand(createAdmin, connection, transaction))
                        {
                            cmd.Parameters.AddWithValue("@user", adminUser);
                            cmd.Parameters.AddWithValue("@pass", adminPass); // En producción usar hashing!
                            cmd.ExecuteNonQuery();
                        }

                        // Insertar productos iniciales de prueba
                        foreach (var prod in productosPrueba)
                        {
                            string insertProd = @"
                                INSERT OR REPLACE INTO Productos (Nombre, Descripcion, Stock, StockMinimo, PrecioCompra, PrecioVenta, CodigoBarras, Moneda)
                                VALUES (@nombre, @desc, @stock, @stockMin, @pCompra, @pVenta, @codigo, @moneda);";
                            using (var cmd = new SqliteCommand(insertProd, connection, transaction))
                            {
                                cmd.Parameters.AddWithValue("@nombre", prod.Nombre);
                                cmd.Parameters.AddWithValue("@desc", prod.Descripcion);
                                cmd.Parameters.AddWithValue("@stock", prod.Stock);
                                cmd.Parameters.AddWithValue("@stockMin", prod.StockMinimo);
                                cmd.Parameters.AddWithValue("@pCompra", prod.PrecioCompra);
                                cmd.Parameters.AddWithValue("@pVenta", prod.PrecioVenta);
                                cmd.Parameters.AddWithValue("@codigo", prod.CodigoBarras);
                                cmd.Parameters.AddWithValue("@moneda", prod.Moneda);
                                cmd.ExecuteNonQuery();
                            }
                        }

                        transaction.Commit();
                    }
                    catch (Exception)
                    {
                        transaction.Rollback();
                        throw;
                    }
                }
            }
        }

        // 3. Login de usuario
        public Usuario? Login(string username, string password)
        {
            using (var connection = new SqliteConnection(DatabaseContext.ConnectionString))
            {
                connection.Open();
                string query = "SELECT Id, Username, Rol FROM Usuarios WHERE Username = @user AND Password = @pass LIMIT 1;";
                using (var cmd = new SqliteCommand(query, connection))
                {
                    cmd.Parameters.AddWithValue("@user", username);
                    cmd.Parameters.AddWithValue("@pass", password);
                    using (var reader = cmd.ExecuteReader())
                    {
                        if (reader.Read())
                        {
                            return new Usuario
                            {
                                Id = reader.GetInt32(0),
                                Username = reader.GetString(1),
                                Rol = reader.GetString(2)
                            };
                        }
                    }
                }
            }
            return null;
        }

        // 4. Búsqueda Inteligente Única (Nombre, Descripción o Código de Barras usando LIKE)
        public List<Producto> BuscarProductos(string filtro)
        {
            var productos = new List<Producto>();
            using (var connection = new SqliteConnection(DatabaseContext.ConnectionString))
            {
                connection.Open();
                string query = @"
                    SELECT Id, Nombre, Descripcion, Stock, StockMinimo, PrecioCompra, PrecioVenta, CodigoBarras, Moneda 
                    FROM Productos 
                    WHERE Nombre LIKE @filtro 
                       OR Descripcion LIKE @filtro 
                       OR CodigoBarras LIKE @filtro;";
                
                using (var cmd = new SqliteCommand(query, connection))
                {
                    cmd.Parameters.AddWithValue("@filtro", $"%{filtro}%");
                    using (var reader = cmd.ExecuteReader())
                    {
                        while (reader.Read())
                        {
                            productos.Add(new Producto
                            {
                                Id = reader.GetInt32(0),
                                Nombre = reader.GetString(1),
                                Descripcion = reader.IsDBNull(2) ? "" : reader.GetString(2),
                                Stock = reader.GetDouble(3),
                                StockMinimo = reader.GetDouble(4),
                                PrecioCompra = reader.GetDouble(5),
                                PrecioVenta = reader.GetDouble(6),
                                CodigoBarras = reader.GetString(7),
                                Moneda = reader.GetString(8)
                            });
                        }
                    }
                }
            }
            return productos;
        }

        // 5. Procesar Venta (Dos Pasos)
        public int RegistrarVenta(string tipoComprobante, string? ruc, string cliente, string metodoPago, string cajero, List<DetalleCarrito> carrito, double tipoCambio = 3.75)
        {
            if (carrito == null || carrito.Count == 0)
                throw new ArgumentException("El carrito de compras está vacío.");

            if (tipoComprobante == "Factura" && string.IsNullOrWhiteSpace(ruc))
                throw new ArgumentException("El RUC es obligatorio para Facturas.");

            using (var connection = new SqliteConnection(DatabaseContext.ConnectionString))
            {
                connection.Open();
                using (var transaction = connection.BeginTransaction())
                {
                    try
                    {
                        // Calcular totales en PEN y USD
                        double totalPEN = 0;
                        double totalUSD = 0;

                        foreach (var item in carrito)
                        {
                            if (item.Producto.Moneda == "PEN")
                            {
                                totalPEN += item.Subtotal;
                                totalUSD += item.Subtotal / tipoCambio;
                            }
                            else
                            {
                                totalUSD += item.Subtotal;
                                totalPEN += item.Subtotal * tipoCambio;
                            }
                        }

                        // Insertar venta cabecera
                        string insertVenta = @"
                            INSERT INTO Ventas (TipoComprobante, Ruc, Cliente, Fecha, TotalPEN, TotalUSD, MetodoPago, Cajero, Estado) 
                            VALUES (@tipo, @ruc, @cliente, @fecha, @totalPen, @totalUsd, @metodo, @cajero, 'Activa');
                            SELECT last_insert_rowid();";

                        int ventaId = 0;
                        using (var cmd = new SqliteCommand(insertVenta, connection, transaction))
                        {
                            cmd.Parameters.AddWithValue("@tipo", tipoComprobante);
                            cmd.Parameters.AddWithValue("@ruc", (object?)ruc ?? DBNull.Value);
                            cmd.Parameters.AddWithValue("@cliente", string.IsNullOrWhiteSpace(cliente) ? "Cliente General" : cliente);
                            cmd.Parameters.AddWithValue("@fecha", DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"));
                            cmd.Parameters.AddWithValue("@totalPen", totalPEN);
                            cmd.Parameters.AddWithValue("@totalUsd", totalUSD);
                            cmd.Parameters.AddWithValue("@metodo", metodoPago);
                            cmd.Parameters.AddWithValue("@cajero", cajero);
                            
                            ventaId = Convert.ToInt32(cmd.ExecuteScalar());
                        }

                        // Registrar detalles y actualizar inventario
                        foreach (var item in carrito)
                        {
                            // Verificar Stock antes de vender
                            string selectStock = "SELECT Stock FROM Productos WHERE Id = @id;";
                            double currentStock = 0;
                            using (var cmd = new SqliteCommand(selectStock, connection, transaction))
                            {
                                cmd.Parameters.AddWithValue("@id", item.Producto.Id);
                                currentStock = Convert.ToDouble(cmd.ExecuteScalar());
                            }

                            if (currentStock < item.Cantidad)
                            {
                                throw new InvalidOperationException($"Stock insuficiente para {item.Producto.Nombre}. Disponible: {currentStock}.");
                            }

                            // Restar Stock
                            string updateStock = "UPDATE Productos SET Stock = Stock - @cant WHERE Id = @id;";
                            using (var cmd = new SqliteCommand(updateStock, connection, transaction))
                            {
                                cmd.Parameters.AddWithValue("@cant", item.Cantidad);
                                cmd.Parameters.AddWithValue("@id", item.Producto.Id);
                                cmd.ExecuteNonQuery();
                            }

                            // Insertar detalle
                            string insertDetalle = @"
                                INSERT INTO DetalleVentas (VentaId, ProductoId, Cantidad, PrecioUnitario, Subtotal, Moneda) 
                                VALUES (@ventaId, @prodId, @cant, @precio, @subtotal, @moneda);";
                            using (var cmd = new SqliteCommand(insertDetalle, connection, transaction))
                            {
                                cmd.Parameters.AddWithValue("@ventaId", ventaId);
                                cmd.Parameters.AddWithValue("@prodId", item.Producto.Id);
                                cmd.Parameters.AddWithValue("@cant", item.Cantidad);
                                cmd.Parameters.AddWithValue("@precio", item.Producto.PrecioVenta);
                                cmd.Parameters.AddWithValue("@subtotal", item.Subtotal);
                                cmd.Parameters.AddWithValue("@moneda", item.Producto.Moneda);
                                cmd.ExecuteNonQuery();
                            }
                        }

                        // Si el pago es "Fiado", registrar en ClientesDeuda
                        if (metodoPago == "Fiado")
                        {
                            string insertDeuda = @"
                                INSERT INTO ClientesDeuda (VentaId, ClienteNombre, MontoDeuda, EstadoPago) 
                                VALUES (@ventaId, @cliente, @monto, 'Pendiente');";
                            using (var cmd = new SqliteCommand(insertDeuda, connection, transaction))
                            {
                                cmd.Parameters.AddWithValue("@ventaId", ventaId);
                                cmd.Parameters.AddWithValue("@cliente", string.IsNullOrWhiteSpace(cliente) ? "Cliente Deudor" : cliente);
                                cmd.Parameters.AddWithValue("@monto", totalPEN); // Deuda base en Soles
                                cmd.ExecuteNonQuery();
                            }
                        }

                        transaction.Commit();
                        return ventaId;
                    }
                    catch (Exception)
                    {
                        transaction.Rollback();
                        throw;
                    }
                }
            }
        }

        // 6. Anulación de Ventas (Retorna Stock, requiere clave Admin validada externamente)
        public void AnularVenta(int ventaId)
        {
            using (var connection = new SqliteConnection(DatabaseContext.ConnectionString))
            {
                connection.Open();
                using (var transaction = connection.BeginTransaction())
                {
                    try
                    {
                        // Verificar que la venta esté activa
                        string checkVenta = "SELECT Estado FROM Ventas WHERE Id = @id;";
                        string estadoActual = "";
                        using (var cmd = new SqliteCommand(checkVenta, connection, transaction))
                        {
                            cmd.Parameters.AddWithValue("@id", ventaId);
                            estadoActual = Convert.ToString(cmd.ExecuteScalar()) ?? "";
                        }

                        if (estadoActual == "Anulada")
                        {
                            throw new InvalidOperationException("Esta venta ya ha sido anulada previamente.");
                        }

                        // Obtener detalles de la venta para devolver stock
                        string selectDetalles = "SELECT ProductoId, Cantidad FROM DetalleVentas WHERE VentaId = @ventaId;";
                        var detalles = new List<(int prodId, double cant)>();
                        using (var cmd = new SqliteCommand(selectDetalles, connection, transaction))
                        {
                            cmd.Parameters.AddWithValue("@ventaId", ventaId);
                            using (var reader = cmd.ExecuteReader())
                            {
                                while (reader.Read())
                                {
                                    detalles.Add((reader.GetInt32(0), reader.GetDouble(1)));
                                }
                            }
                        }

                        // Devolver el stock
                        foreach (var det in detalles)
                        {
                            string returnStock = "UPDATE Productos SET Stock = Stock + @cant WHERE Id = @id;";
                            using (var cmd = new SqliteCommand(returnStock, connection, transaction))
                            {
                                cmd.Parameters.AddWithValue("@cant", det.cant);
                                cmd.Parameters.AddWithValue("@id", det.prodId);
                                cmd.ExecuteNonQuery();
                            }
                        }

                        // Marcar venta como Anulada
                        string updateVenta = "UPDATE Ventas SET Estado = 'Anulada' WHERE Id = @id;";
                        using (var cmd = new SqliteCommand(updateVenta, connection, transaction))
                        {
                            cmd.Parameters.AddWithValue("@id", ventaId);
                            cmd.ExecuteNonQuery();
                        }

                        // Desactivar deudas asociadas si existieran
                        string updateDeuda = "UPDATE ClientesDeuda SET EstadoPago = 'Pagado', MontoDeuda = 0 WHERE VentaId = @ventaId;";
                        using (var cmd = new SqliteCommand(updateDeuda, connection, transaction))
                        {
                            cmd.Parameters.AddWithValue("@ventaId", ventaId);
                            cmd.ExecuteNonQuery();
                        }

                        transaction.Commit();
                    }
                    catch (Exception)
                    {
                        transaction.Rollback();
                        throw;
                    }
                }
            }
        }

        // 7. Reporte de Caja y Arqueo Conciliado
        public ReporteArqueo GenerarArqueoDiario(double efectivoCajeroPEN, double efectivoCajeroUSD)
        {
            var arqueo = new ReporteArqueo
            {
                EfectivoRealEntregadoPEN = efectivoCajeroPEN,
                EfectivoRealEntregadoUSD = efectivoCajeroUSD
            };

            using (var connection = new SqliteConnection(DatabaseContext.ConnectionString))
            {
                connection.Open();

                // Sumas de ventas del día activas agrupadas por método de pago
                string query = @"
                    SELECT MetodoPago, SUM(TotalPEN), SUM(TotalUSD) 
                    FROM Ventas 
                    WHERE Estado = 'Activa' AND Fecha >= date('now') 
                    GROUP BY MetodoPago;";

                using (var cmd = new SqliteCommand(query, connection))
                {
                    using (var reader = cmd.ExecuteReader())
                    {
                        while (reader.Read())
                        {
                            string metodo = reader.GetString(0);
                            double sumPen = reader.GetDouble(1);
                            double sumUsd = reader.GetDouble(2);

                            switch (metodo)
                            {
                                case "Efectivo":
                                    arqueo.TotalSistemaEfectivoPEN += sumPen;
                                    arqueo.TotalSistemaEfectivoUSD += sumUsd;
                                    break;
                                case "Yape":
                                case "Plin":
                                    arqueo.TotalSistemaYapePlin += sumPen;
                                    break;
                                case "Tarjeta":
                                    arqueo.TotalSistemaTarjeta += sumPen;
                                    break;
                                case "Fiado":
                                    arqueo.TotalSistemaFiado += sumPen;
                                    break;
                            }
                        }
                    }
                }
            }

            return arqueo;
        }
    }
}
