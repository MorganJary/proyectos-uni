// Diseño de las tablas DynamoDB del componente Quizzes + Progreso.
// Es la referencia para el Terraform (infra/) y lo usan las pruebas para crear las tablas en local.
// Se diseñó desde los patrones de acceso, no desde las tablas de Postgres:
//  - eventos:  agregar un evento y leer el historial de un trabajador en un curso, en orden
//  - progreso: leer y guardar la proyección de un trabajador en un curso
//  - quizzes:  leer un quiz por su id
export const TABLAS = Object.freeze({
    eventos: {
        nombre: 'kimunko-eventos',
        // streamId = "usuarioId#cursoId" agrupa la historia de una persona en un curso;
        // secuencia (número) la ordena y hace imposible guardar dos eventos con el mismo número.
        clave: { particion: 'streamId', orden: 'secuencia' },
        definicion: {
            AttributeDefinitions: [
                { AttributeName: 'streamId', AttributeType: 'S' },
                { AttributeName: 'secuencia', AttributeType: 'N' },
            ],
            KeySchema: [
                { AttributeName: 'streamId', KeyType: 'HASH' },
                { AttributeName: 'secuencia', KeyType: 'RANGE' },
            ],
            // Streams avisa a la Lambda del proyector cada vez que se agrega un evento
            StreamSpecification: { StreamEnabled: true, StreamViewType: 'NEW_IMAGE' },
        },
    },
    progreso: {
        nombre: 'kimunko-progreso',
        clave: { particion: 'usuarioId', orden: 'cursoId' },
        definicion: {
            AttributeDefinitions: [
                { AttributeName: 'usuarioId', AttributeType: 'S' },
                { AttributeName: 'cursoId', AttributeType: 'S' },
            ],
            KeySchema: [
                { AttributeName: 'usuarioId', KeyType: 'HASH' },
                { AttributeName: 'cursoId', KeyType: 'RANGE' },
            ],
        },
    },
    quizzes: {
        nombre: 'kimunko-quizzes',
        clave: { particion: 'id' },
        definicion: {
            AttributeDefinitions: [{ AttributeName: 'id', AttributeType: 'S' }],
            KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
        },
    },
});