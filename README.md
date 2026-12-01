# Secret Santa familiar

App web para organizar el Secret Santa desde el celular y mandar a cada persona, por WhatsApp, a quién le toca regalarle.

- **`index.html`**: el panel de quien organiza. Se instala en el iPhone desde Safari (Compartir → Agregar a pantalla de inicio). Todo se guarda solo en ese celular; no hay servidor ni base de datos.
- **`ver.html`**: la página que abre cada familiar desde el link. Muestra en letra grande a quién le hace el regalo.

## Funciones

- Importar contactos desde un archivo `.vcf` exportado de Contactos del iPhone, o cargarlos a mano.
- Pasa los números de Argentina al formato de WhatsApp (`549` + característica + número), aunque estén guardados con `0` o `15`.
- Parejas y exclusiones: personas que no se pueden tocar entre sí.
- Sorteo sin límite de participantes.
- Dos formas de envío: **link secreto** (quien organiza no ve el resultado) o **mensaje directo** con el nombre en el texto.

## Cómo funciona el link

El resultado va dentro del propio link (después del `#`), ofuscado para que nadie lo lea por accidente. No es un cifrado fuerte: alcanza para un juego familiar, no para guardar secretos.
