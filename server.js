import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

dotenv.config();
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(process.cwd(), 'public')));

const upload = multer({ dest: 'uploads/' });

async function generarPDFConDatos(payload) {
  const templatesDir = path.join(process.cwd(), 'templates');
  const templatePath = path.join(templatesDir, 'formato_base.pdf');
  let pdfDoc;

  if (fs.existsSync(templatePath)) {
    const templateBytes = fs.readFileSync(templatePath);
    pdfDoc = await PDFDocument.load(templateBytes, { updateFieldAppearances: true });

    const form = pdfDoc.getForm();
    const fields = form.getFields();

    if (fields && fields.length > 0) {
      const map = {
        nombre: ['Nombre', 'nombre', 'alumno_nombre', 'student_name'],
        matricula: ['Matricula', 'Matrícula', 'matricula', 'ID'],
        programa: ['Programa', 'ProgramaAcad', 'carrera'],
        periodo: ['Periodo', 'periodo', 'term'],
        correo: ['Correo', 'Email', 'email', 'mail'],
        telefono: ['Telefono', 'Teléfono', 'phone']
      };

      const valueByKey = (key) => payload[key] || '';

      for (const f of fields) {
        const name = f.getName();
        const lower = name.toLowerCase();
        let matchedKey = null;
        for (const [k, list] of Object.entries(map)) {
          if (list.some((alias) => alias.toLowerCase() === lower)) {
            matchedKey = k; break;
          }
        }
        if (matchedKey) {
          try { f.setText(String(valueByKey(matchedKey))); } catch {}
        }
      }

      if (payload.adicionales && Array.isArray(payload.adicionales)) {
        const page = pdfDoc.addPage();
        const { width, height } = page.getSize();
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontSize = 12;
        page.drawText('Campos adicionales', { x: 50, y: height - 50, size: 16, font });
        let y = height - 80;
        payload.adicionales.forEach((it) => {
          page.drawText(`${it.label}: ${it.value || ''}`, { x: 50, y, size: fontSize, font });
          y -= 18;
        });
      }

      form.updateFieldAppearances();
    } else {
      const pages = pdfDoc.getPages();
      const page = pages[0] || pdfDoc.addPage();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const { width, height } = page.getSize();

      const drawRow = (label, value, row) => {
        const y = height - 80 - row * 22;
        page.drawText(`${label}: ${value || ''}`, { x: 50, y, size: 12, font, color: rgb(0,0,0) });
      };

      drawRow('Nombre', payload.nombre, 0);
      drawRow('Matrícula', payload.matricula, 1);
      drawRow('Programa', payload.programa, 2);
      drawRow('Periodo', payload.periodo, 3);
      drawRow('Correo', payload.correo, 4);
      drawRow('Teléfono', payload.telefono, 5);

      if (payload.adicionales && Array.isArray(payload.adicionales)) {
        payload.adicionales.forEach((it, idx) => {
          drawRow(it.label, it.value, 7 + idx);
        });
      }
    }
  } else {
    pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595.28, 841.89]);
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const { width, height } = page.getSize();

    page.drawText('Solicitud / Formato de Vinculación', { x: 50, y: height - 50, size: 18, font });
    const draw = (t, v, i) => page.drawText(`${t}: ${v || ''}`, { x: 50, y: height - 90 - (i*22), size: 12, font });
    const campos = [
      ['Nombre', payload.nombre],
      ['Matrícula', payload.matricula],
      ['Programa', payload.programa],
      ['Periodo', payload.periodo],
      ['Correo', payload.correo],
      ['Teléfono', payload.telefono]
    ];
    campos.forEach((c, i) => draw(c[0], c[1], i));

    if (payload.adicionales && Array.isArray(payload.adicionales)) {
      let base = campos.length;
      payload.adicionales.forEach((it, i) => draw(it.label, it.value, base + i));
    }
  }

  const pdfBytes = await pdfDoc.save();
  return pdfBytes;
}

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: String(process.env.SMTP_SECURE || 'false') === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

app.get('/api/pdf-base', (req, res) => {
  const file = path.join(process.cwd(), 'templates', 'formato_base.pdf');
  if (fs.existsSync(file)) {
    res.sendFile(file);
  } else {
    res.status(404).json({ error: 'No se encontró formato_base.pdf en /templates' });
  }
});

app.post('/api/generar-y-enviar', async (req, res) => {
  try {
    const payload = req.body;

    if (!payload?.correoDestino) {
      return res.status(400).json({ ok: false, message: 'Falta correo destino del alumno' });
    }

    const pdfBytes = await generarPDFConDatos(payload);

    const mailOptions = {
      from: `${process.env.MAIL_FROM_NAME || 'Vinculación'} <${process.env.MAIL_FROM_ADDRESS || process.env.SMTP_USER}>`,
      to: payload.correoDestino,
      cc: process.env.ADMIN_EMAIL || undefined,
      subject: `Documento de Vinculación – ${payload.nombre || ''}`,
      text: 'Adjuntamos tu documento generado. Conserva este correo como comprobante.',
      attachments: [{ filename: 'documento_vinculacion.pdf', content: Buffer.from(pdfBytes) }]
    };

    await transporter.sendMail(mailOptions);
    res.json({ ok: true, message: 'Documento generado y enviado correctamente.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, message: 'Error al generar o enviar el documento.' });
  }
});

app.post('/api/subir-pdf-base', upload.single('pdf'), (req, res) => {
  try {
    const tmp = req.file?.path;
    if (!tmp) return res.status(400).json({ ok: false, message: 'No se adjuntó PDF' });
    const destDir = path.join(process.cwd(), 'templates');
    if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
    const dest = path.join(destDir, 'formato_base.pdf');
    fs.renameSync(tmp, dest);
    res.json({ ok: true, message: 'PDF base actualizado.' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, message: 'No se pudo actualizar el PDF base.' });
  }
});

app.listen(PORT, () => console.log(`🚀 Servidor en http://localhost:${PORT}`));
