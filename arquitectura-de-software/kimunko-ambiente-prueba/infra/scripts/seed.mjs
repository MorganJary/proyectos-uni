// ===== Cambio 14: S7 Seed de sedes, administrador y curso de demostración · Autor: Sebastián Bunzli · INICIO =====
// @responsable: Sebastián (Seba) · rol Infraestructura
// Seed de un ambiente (Plan v4, S7): las dos sedes, el administrador inicial y un curso de demostración publicado.
// Cada ítem se arma con las entidades del backend de César (Sede, Perfil, Curso), así que un dato que no cumpla sus
// reglas hace fallar el seed antes de escribir nada. Es idempotente: lo que ya existe no se toca.
//
// El administrador necesita un perfil "activo" en la tabla de perfiles; si no, el trigger pre authentication de
// Cognito lo bloquea con CUENTA_PENDIENTE (CONTRATO.md, notas de César).
//
// Uso (requiere npm ci en backend/ y credenciales del laboratorio):
//   ADMIN_EMAIL=... ADMIN_NOMBRE="..." ADMIN_RUT=12345678-5 ADMIN_PASSWORD=... node infra/scripts/seed.mjs [dev|prod]
//   node infra/scripts/seed.mjs dev --simular    -> muestra lo que escribiría, sin AWS ni credenciales
import { createRequire } from 'node:module';
import { Sede } from '../../backend/src/domain/entities/Sede.js';
import { Perfil } from '../../backend/src/domain/entities/Perfil.js';
import { Curso } from '../../backend/src/domain/entities/Curso.js';
import { digitoVerificador } from '../../backend/src/domain/entities/Rut.js';

const ambiente = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'dev';
const simular = process.argv.includes('--simular');
const tabla = (nombre) => `kimunko-${ambiente}-${nombre}`;
const ahora = new Date().toISOString();

const sedes = [
    new Sede({ id: 'hualpen', nombre: 'Hualpén', ciudad: 'Hualpén', creadaEn: ahora }),
    new Sede({ id: 'coyhaique', nombre: 'Coyhaique', ciudad: 'Coyhaique', creadaEn: ahora }),
];

const admin = {
    email: process.env.ADMIN_EMAIL ?? (simular ? 'admin@ejemplo.cl' : undefined),
    nombre: process.env.ADMIN_NOMBRE ?? (simular ? 'Administración Alumco' : undefined),
    rut: process.env.ADMIN_RUT ?? (simular ? `11111111-${digitoVerificador('11111111')}` : undefined),
    password: process.env.ADMIN_PASSWORD,
    sede: process.env.ADMIN_SEDE ?? 'hualpen',
};
for (const campo of ['email', 'nombre', 'rut']) if (!admin[campo]) throw new Error(`falta ADMIN_${campo.toUpperCase()}`);
if (!simular && !admin.password) throw new Error('falta ADMIN_PASSWORD (al menos 8 caracteres)');

const perfilAdmin = (sub) =>
    new Perfil({
        id: sub,
        email: admin.email,
        nombre: admin.nombre,
        rut: admin.rut,
        estado: 'activo',
        rol: 'admin',
        sedeId: admin.sede,
        solicitadoEn: ahora,
        aprobadoPor: 'seed',
        aprobadoEn: ahora,
    });

const cursoDemo = (creadoPor) =>
    new Curso({
        id: 'curso-demo',
        titulo: 'Inducción a KimünKo',
        descripcion: 'Curso de demostración: cómo usar la plataforma de capacitación de Alumco.',
        estado: 'publicado',
        modulos: [
            {
                id: 'bienvenida',
                titulo: 'Bienvenida',
                tipo: 'texto',
                contenido: 'KimünKo reúne los cursos de Alumco. Completa cada módulo en orden para obtener tu certificado.',
                duracionMinutos: 5,
            },
        ],
        creadoPor,
        creadoEn: ahora,
        publicadoEn: ahora,
    });

// Objetos planos, como los guardan los repositorios de César
const plano = (x) => JSON.parse(JSON.stringify(x));

if (simular) {
    console.log(JSON.stringify({
        [tabla('sedes')]: sedes.map(plano),
        [tabla('perfiles')]: [plano(perfilAdmin('<sub de Cognito>'))],
        [tabla('cursos')]: [plano(cursoDemo('<sub de Cognito>'))],
        cognito: { pool: `kimunko-${ambiente}-usuarios`, usuario: admin.email, grupo: 'admin', sede: admin.sede },
    }, null, 2));
    process.exit(0);
}

// ---------- Escritura en AWS con el SDK que ya trae el backend ----------
const requerir = createRequire(new URL('../../backend/package.json', import.meta.url));
const { DynamoDBClient } = requerir('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand } = requerir('@aws-sdk/lib-dynamodb');
const cip = requerir('@aws-sdk/client-cognito-identity-provider');

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const cognito = new cip.CognitoIdentityProviderClient({});

async function ponerSiNoExiste(nombreTabla, item, clave = 'id') {
    try {
        await ddb.send(new PutCommand({
            TableName: nombreTabla,
            Item: plano(item),
            ConditionExpression: `attribute_not_exists(${clave})`,
        }));
        console.log(`creado: ${nombreTabla} / ${item[clave]}`);
    } catch (e) {
        if (e.name !== 'ConditionalCheckFailedException') throw e;
        console.log(`ya existía: ${nombreTabla} / ${item[clave]}`);
    }
}

async function poolId() {
    const nombre = `kimunko-${ambiente}-usuarios`;
    const { UserPools } = await cognito.send(new cip.ListUserPoolsCommand({ MaxResults: 60 }));
    const pool = UserPools.find((p) => p.Name === nombre);
    if (!pool) throw new Error(`no existe el User Pool ${nombre}: corre terraform apply primero`);
    return pool.Id;
}

async function asegurarAdmin(UserPoolId) {
    const subDe = (atributos) => atributos.find((a) => a.Name === 'sub').Value;
    try {
        const u = await cognito.send(new cip.AdminGetUserCommand({ UserPoolId, Username: admin.email }));
        console.log(`ya existía: usuario ${admin.email} en Cognito`);
        return subDe(u.UserAttributes);
    } catch (e) {
        if (e.name !== 'UserNotFoundException') throw e;
    }
    // El trigger pre sign-up de César valida el RUT también en AdminCreateUser
    const creado = await cognito.send(new cip.AdminCreateUserCommand({
        UserPoolId,
        Username: admin.email,
        MessageAction: 'SUPPRESS',
        UserAttributes: [
            { Name: 'email', Value: admin.email },
            { Name: 'email_verified', Value: 'true' },
            { Name: 'name', Value: admin.nombre },
            { Name: 'custom:rut', Value: admin.rut },
            { Name: 'custom:sede', Value: admin.sede },
        ],
    }));
    await cognito.send(new cip.AdminSetUserPasswordCommand({
        UserPoolId, Username: admin.email, Password: admin.password, Permanent: true,
    }));
    await cognito.send(new cip.AdminAddUserToGroupCommand({ UserPoolId, Username: admin.email, GroupName: 'admin' }));
    console.log(`creado: usuario ${admin.email} en Cognito, grupo admin`);
    return subDe(creado.User.Attributes);
}

for (const sede of sedes) await ponerSiNoExiste(tabla('sedes'), sede);
const sub = await asegurarAdmin(await poolId());
await ponerSiNoExiste(tabla('perfiles'), perfilAdmin(sub));
await ponerSiNoExiste(tabla('cursos'), cursoDemo(sub));
console.log(`Seed de ${ambiente} listo. El administrador entra con ${admin.email}.`);
// ===== Cambio 14: FIN =====
