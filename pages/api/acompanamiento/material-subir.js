// Firma el permiso para que el navegador suba el PDF derecho al blob, sin pasar por acá.
//
// Es el mismo camino que /api/cv-upload y por el mismo motivo: una función serverless no acepta
// cuerpos de más de 4,5 MB y un PDF de sesión con capturas los pasa fácil.
//
// Privado a propósito: el PDF lleva el CV de la persona y lo que hablaron en la sesión. Se abre por
// /api/acompanamiento/material?id=..., que mira quién entró.
import { handleUpload } from "@vercel/blob/client";
import { quienEs, tokenDeCookie } from "../../../lib/acompanamiento";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const json = await handleUpload({
      request: req,
      body: req.body,
      onBeforeGenerateToken: async () => {
        const yo = await quienEs(tokenDeCookie(req));
        if (!yo || yo.rol !== "coach") throw new Error("Los PDF los sube Cande.");
        return {
          allowedContentTypes: ["application/pdf"],
          maximumSizeInBytes: 25 * 1024 * 1024,
          addRandomSuffix: true,
          access: "private",
        };
      },
      onUploadCompleted: async () => {},
    });
    return res.status(200).json(json);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
}
