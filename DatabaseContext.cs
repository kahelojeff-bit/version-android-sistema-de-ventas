using System;
using System.IO;
using Microsoft.Data.Sqlite;

namespace ProyectoPos
{
    public static class DatabaseContext
    {
        private const string DbName = "pos_store.db";
        public static string ConnectionString => $"Data Source={DbName}";

        public static void InitializeDatabase()
        {
            bool isNewDb = !File.Exists(DbName);

            using (var connection = new SqliteConnection(ConnectionString))
            {
                connection.Open();

                // 1. Configuracion de la Tienda
                string tblConfig = @"
                    CREATE TABLE IF NOT EXISTS ConfiguracionTienda (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        NombreTienda TEXT NOT NULL,
                        LogoRuta TEXT,
                        RegistroCompletado INTEGER DEFAULT 0
                    );";

                // 2. Usuarios y Roles (Administrador, Supervisor, Cajero)
                string tblUsuarios = @"
                    CREATE TABLE IF NOT EXISTS Usuarios (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        Username TEXT UNIQUE NOT NULL,
                        Password TEXT NOT NULL,
                        Rol TEXT NOT NULL
                    );";

                // 3. Productos del Inventario
                string tblProductos = @"
                    CREATE TABLE IF NOT EXISTS Productos (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        Nombre TEXT NOT NULL,
                        Descripcion TEXT,
                        Stock REAL NOT NULL DEFAULT 0,
                        StockMinimo REAL NOT NULL DEFAULT 0,
                        PrecioCompra REAL NOT NULL DEFAULT 0,
                        PrecioVenta REAL NOT NULL DEFAULT 0,
                        CodigoBarras TEXT UNIQUE NOT NULL,
                        Moneda TEXT NOT NULL CHECK(Moneda IN ('PEN', 'USD'))
                    );";

                // 4. Ventas (Cabecera)
                string tblVentas = @"
                    CREATE TABLE IF NOT EXISTS Ventas (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        TipoComprobante TEXT NOT NULL CHECK(TipoComprobante IN ('Boleta', 'Factura')),
                        Ruc TEXT,
                        Cliente TEXT,
                        Fecha TEXT NOT NULL,
                        TotalPEN REAL NOT NULL DEFAULT 0,
                        TotalUSD REAL NOT NULL DEFAULT 0,
                        MetodoPago TEXT NOT NULL CHECK(MetodoPago IN ('Efectivo', 'Yape', 'Plin', 'Tarjeta', 'Fiado')),
                        Cajero TEXT NOT NULL,
                        Estado TEXT NOT NULL DEFAULT 'Activa' CHECK(Estado IN ('Activa', 'Anulada'))
                    );";

                // 5. Detalles de la Venta
                string tblDetalles = @"
                    CREATE TABLE IF NOT EXISTS DetalleVentas (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        VentaId INTEGER NOT NULL,
                        ProductoId INTEGER NOT NULL,
                        Cantidad REAL NOT NULL,
                        PrecioUnitario REAL NOT NULL,
                        Subtotal REAL NOT NULL,
                        Moneda TEXT NOT NULL,
                        FOREIGN KEY (VentaId) REFERENCES Ventas(Id),
                        FOREIGN KEY (ProductoId) REFERENCES Productos(Id)
                    );";

                // 6. Registro de Deudas (Fiados)
                string tblDeudas = @"
                    CREATE TABLE IF NOT EXISTS ClientesDeuda (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        VentaId INTEGER NOT NULL,
                        ClienteNombre TEXT NOT NULL,
                        MontoDeuda REAL NOT NULL,
                        EstadoPago TEXT NOT NULL DEFAULT 'Pendiente' CHECK(EstadoPago IN ('Pendiente', 'Pagado')),
                        FOREIGN KEY (VentaId) REFERENCES Ventas(Id)
                    );";

                using (var cmd = new SqliteCommand(tblConfig, connection)) cmd.ExecuteNonQuery();
                using (var cmd = new SqliteCommand(tblUsuarios, connection)) cmd.ExecuteNonQuery();
                using (var cmd = new SqliteCommand(tblProductos, connection)) cmd.ExecuteNonQuery();
                using (var cmd = new SqliteCommand(tblVentas, connection)) cmd.ExecuteNonQuery();
                using (var cmd = new SqliteCommand(tblDetalles, connection)) cmd.ExecuteNonQuery();
                using (var cmd = new SqliteCommand(tblDeudas, connection)) cmd.ExecuteNonQuery();

                // Seed inicial opcional si es base de datos nueva
                if (isNewDb)
                {
                    // Insertar configuración inicial vacía para arrancar onboarding
                    string seedConfig = "INSERT INTO ConfiguracionTienda (NombreTienda, LogoRuta, RegistroCompletado) VALUES ('Pixel Bazaar Demo', '', 0);";
                    using (var cmd = new SqliteCommand(seedConfig, connection)) cmd.ExecuteNonQuery();
                }
            }
        }

        public static void BackupDatabase(string destinationPath)
        {
            if (File.Exists(DbName))
            {
                File.Copy(DbName, destinationPath, true);
            }
            else
            {
                throw new FileNotFoundException("La base de datos original no existe aún.");
            }
        }
    }
}
