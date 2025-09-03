Instrucciones rápidas para usar el proyecto en VS Code

1) Requisitos: Node.js 18+ y npm
2) Abrir la carpeta en VS Code.
3) En la terminal del proyecto ejecutar:
   npm install
4) Copiar .env.example a .env y colocar tus credenciales SMTP.
5) Colocar tu PDF oficial como templates/formato_base.pdf
   (crea la carpeta templates/ y sube el PDF ahí)
6) Iniciar el servidor:
   npm run dev
7) Abrir en el navegador: http://localhost:3000

Notas:
- Si tu PDF contiene campos (AcroForm) el sistema intentará autocompletar.
- Se enviará el PDF generado al correo indicado y se hará CC al correo del área (ADMIN_EMAIL).
- Puedes modificar estilos en public/styles.css y la UI en public/index.html.
