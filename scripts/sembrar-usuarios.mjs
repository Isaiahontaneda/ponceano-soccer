// Crea los usuarios de DEMOSTRACIÓN: 2 recepcionistas y 15 clientes con correo @ponceano.test.
//
// Se ejecuta a mano, en local (nunca en Vercel):
//   node --env-file=.env.local scripts/sembrar-usuarios.mjs     (o: npm run sembrar:usuarios)
//
// Necesita en .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY y DEMO_CONTRASENIA.
// La contraseña de todos los usuarios de demostración sale de DEMO_CONTRASENIA: nunca se escribe en el código,
// ni se imprime, ni se guarda en la tabla "usuarios".
//
// Se puede ejecutar varias veces: si el correo ya está en "usuarios", lo salta.
// El dominio .test está reservado: nunca recibe correos reales.
//
// No importa backend/supabase/admin.js porque usa "server-only" y falla fuera de Next.js.
import { createClient } from "@supabase/supabase-js";
import { validarContrasenia } from "../backend/validaciones/usuario.js";

const RECEPCIONISTAS = [
  { correo: "recepcion1@ponceano.test", nombre: "Gabriela", apellido: "Moreira" },
  { correo: "recepcion2@ponceano.test", nombre: "Luis Fernando", apellido: "Cedeño" },
];

const CLIENTES = [
  { nombre: "Andrés", apellido: "Vera Zambrano" },
  { nombre: "María José", apellido: "Alcívar" },
  { nombre: "Carlos", apellido: "Mendoza Loor" },
  { nombre: "Daniela", apellido: "Intriago" },
  { nombre: "José Luis", apellido: "Macías" },
  { nombre: "Valeria", apellido: "Pazmiño" },
  { nombre: "Kevin", apellido: "Chávez Bravo" },
  { nombre: "Fernanda", apellido: "Quiñónez" },
  { nombre: "Jorge", apellido: "Villacís" },
  { nombre: "Camila", apellido: "Ortega Ruiz" },
  { nombre: "Diego", apellido: "Salazar" },
  { nombre: "Paola", apellido: "Cevallos" },
  { nombre: "Ricardo", apellido: "Andrade" },
  { nombre: "Estefanía", apellido: "Guerrero" },
  { nombre: "Sebastián", apellido: "Ponce Delgado" },
].map((c, i) => ({ ...c, correo: `cliente${String(i + 1).padStart(2, "0")}@ponceano.test` }));

const USUARIOS = [
  ...RECEPCIONISTAS.map((u) => ({ ...u, rol: "RECEPCIONISTA" })),
  ...CLIENTES.map((u) => ({ ...u, rol: "CLIENTE" })),
];

// Detiene el script con un mensaje claro (sin datos sensibles).
function detener(mensaje) {
  console.error(`✗ ${mensaje}`);
  process.exit(1);
}

function leerEntorno() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.SUPABASE_SECRET_KEY;
  const contrasenia = process.env.DEMO_CONTRASENIA;

  if (!url || !llave) detener("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY en .env.local.");
  if (!contrasenia) detener("Falta DEMO_CONTRASENIA en .env.local (la contraseña de los usuarios de demostración).");

  const errorContrasenia = validarContrasenia(contrasenia);
  if (errorContrasenia) detener(`DEMO_CONTRASENIA no cumple las reglas: ${errorContrasenia}`);

  return { url, llave, contrasenia };
}

// Crea un usuario con el mismo patrón que backend/controladores/usuarios/usuarios.js:
// cuenta en Auth, fila en "usuarios" y rollback de la cuenta si la fila falla.
// Devuelve "creado", "existente" o un mensaje de error.
async function crearUsuario(admin, usuario, contrasenia) {
  const { data: existente, error: errorBusqueda } = await admin
    .from("usuarios")
    .select("id")
    .eq("correo", usuario.correo)
    .maybeSingle();
  if (errorBusqueda) return `no se pudo buscar (${errorBusqueda.message})`;
  if (existente) return "existente";

  const { data: creado, error: errorAuth } = await admin.auth.admin.createUser({
    email: usuario.correo,
    password: contrasenia,
    email_confirm: true,
  });
  if (errorAuth || !creado?.user) {
    if (errorAuth?.code === "email_exists") {
      return "la cuenta ya existe en Auth pero no en \"usuarios\"; bórrala en Supabase → Authentication y vuelve a ejecutar";
    }
    return `no se pudo crear la cuenta (${errorAuth?.message ?? "sin detalle"})`;
  }

  const id = creado.user.id;
  const { error: errorInsert } = await admin.from("usuarios").insert({
    id,
    correo: usuario.correo,
    nombre: usuario.nombre,
    apellido: usuario.apellido,
    rol: usuario.rol,
  });
  if (errorInsert) {
    // Rollback: no dejar una cuenta de Auth sin su fila en "usuarios".
    const { error: errorRollback } = await admin.auth.admin.deleteUser(id);
    const rollback = errorRollback ? `; además falló el rollback (${errorRollback.message})` : "";
    return `no se pudo guardar en "usuarios" (${errorInsert.message})${rollback}`;
  }
  return "creado";
}

async function principal() {
  const { url, llave, contrasenia } = leerEntorno();
  const admin = createClient(url, llave, { auth: { autoRefreshToken: false, persistSession: false } });

  const resumen = { creados: 0, existentes: 0, fallidos: 0 };

  // Uno por uno, en orden: son pocos y así el registro se lee fácil.
  for (const usuario of USUARIOS) {
    const resultado = await crearUsuario(admin, usuario, contrasenia);
    if (resultado === "creado") {
      resumen.creados++;
      console.log(`✓ ${usuario.correo} (${usuario.rol}) creado`);
    } else if (resultado === "existente") {
      resumen.existentes++;
      console.log(`· ${usuario.correo} ya existe, se salta`);
    } else {
      resumen.fallidos++;
      console.log(`✗ ${usuario.correo}: ${resultado}`);
    }
  }

  console.log(
    `\nResumen: ${resumen.creados} creados, ${resumen.existentes} ya existentes, ${resumen.fallidos} fallidos.`
  );
  if (resumen.fallidos > 0) process.exit(1);
}

principal().catch((error) => detener(`Error inesperado: ${error?.message ?? error}`));
