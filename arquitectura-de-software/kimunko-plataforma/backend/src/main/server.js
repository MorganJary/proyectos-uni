import { crearApp } from './app.js';

const puerto = process.env.PORT ?? 3000;
crearApp().listen(puerto, () => console.log(`API de KimunKo en http://localhost:${puerto}`));
