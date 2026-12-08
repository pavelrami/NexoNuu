import app from './app.js';

// Solo abre el puerto. La aplicación (rutas y middleware) vive en app.js.
const port = Number(process.env.PORT || 3001);
app.listen(port, '127.0.0.1', () => console.log(`Nexo Nuu API disponible en http://localhost:${port}`));
