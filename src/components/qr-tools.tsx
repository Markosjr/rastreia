"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import { Camera, CameraOff, ImageUp, Search, ScanLine } from "lucide-react";

export function parseProductCode(value: string): string {
  const trimmed = value.trim().toUpperCase();
  return trimmed.startsWith("RASTREIA:PRODUCT:")
    ? trimmed.slice("RASTREIA:PRODUCT:".length)
    : trimmed;
}

export function ProductQr({ code }: { code: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(`rastreia:product:${code}`, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#123C3A", light: "#FFFFFF" },
    }).then((url) => {
      if (alive) setSrc(url);
    });
    return () => {
      alive = false;
    };
  }, [code]);
  return (
    <div className="qr-block">
      <div className="qr-image">
        {src ? (
          <Image
            src={src}
            width={168}
            height={168}
            alt={`Código QR do produto ${code}`}
            unoptimized
          />
        ) : (
          <span className="qr-loading">Gerando QR...</span>
        )}
      </div>
      <div>
        <strong>QR de identificação</strong>
        <span>Escaneie para selecionar este produto.</span>
        <code>rastreia:product:{code}</code>
      </div>
    </div>
  );
}

export function ProductLookup({
  onCode,
  label = "Consultar por código ou QR",
}: {
  onCode: (code: string) => void;
  label?: string;
}) {
  const [value, setValue] = useState("");
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const generationRef = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  function resolve(raw: string) {
    const code = parseProductCode(raw);
    if (!code) {
      setMessage("Digite um código ou leia um QR de produto.");
      return;
    }
    setValue(raw);
    setMessage("");
    onCode(code);
  }
  function stopTracks(video = activeVideoRef.current ?? videoRef.current) {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    const attached = video?.srcObject;
    if (attached instanceof MediaStream)
      attached.getTracks().forEach((track) => track.stop());
    if (video) video.srcObject = null;
  }
  function stop() {
    generationRef.current++;
    controlsRef.current?.stop();
    controlsRef.current = null;
    stopTracks();
    setScanning(false);
  }
  useEffect(
    () => () => {
      generationRef.current++;
      controlsRef.current?.stop();
      controlsRef.current = null;
      stopTracks();
    },
    [],
  );
  async function start() {
    setMessage("");
    if (!window.isSecureContext) {
      setMessage(
        "A câmera exige HTTPS ou localhost. Em celular com IP HTTP, use o código manual ou envie uma imagem do QR.",
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage(
        "Câmera indisponível neste navegador. Digite o código ou envie uma imagem do QR.",
      );
      return;
    }
    const generation = ++generationRef.current;
    setScanning(true);
    let video: HTMLVideoElement | null = null;
    let acquiredStream: MediaStream | null = null;
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      if (generationRef.current !== generation || !videoRef.current) return;
      video = videoRef.current;
      activeVideoRef.current = video;
      const reader = new BrowserQRCodeReader();
      acquiredStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (generationRef.current !== generation) {
        acquiredStream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = acquiredStream;
      const controls = await reader.decodeFromStream(
        acquiredStream,
        video,
        (result) => {
          if (result && generationRef.current === generation) {
            resolve(result.getText());
            stop();
          }
        },
      );
      if (generationRef.current !== generation) {
        controls.stop();
        acquiredStream.getTracks().forEach((track) => track.stop());
        return;
      }
      controlsRef.current = controls;
    } catch (error) {
      if (generationRef.current !== generation) {
        acquiredStream?.getTracks().forEach((track) => track.stop());
        return;
      }
      stop();
      setMessage(
        error instanceof Error &&
          (error.name === "NotAllowedError" ||
            error.name === "PermissionDeniedError")
          ? "Permissão da câmera negada. Autorize nas configurações do navegador ou use o código manual."
          : "Não foi possível abrir a câmera. Digite o código ou envie uma imagem do QR.",
      );
    }
  }
  async function readFile(file?: File) {
    if (!file) return;
    setMessage("");
    const url = URL.createObjectURL(file);
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      const result = await new BrowserQRCodeReader().decodeFromImageUrl(url);
      resolve(result.getText());
    } catch {
      setMessage(
        "Não encontrei um QR legível nesta imagem. Tente outra imagem ou digite o código.",
      );
    } finally {
      URL.revokeObjectURL(url);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  return (
    <div className="lookup">
      <label htmlFor="product-lookup">{label}</label>
      <div className="lookup-row">
        <input
          id="product-lookup"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              resolve(value);
            }
          }}
          placeholder="Ex.: PF-001 ou rastreia:product:PF-001"
        />
        <button
          type="button"
          className="button button-secondary"
          onClick={() => resolve(value)}
        >
          <Search size={17} /> Buscar
        </button>
      </div>
      <div className="lookup-actions">
        <button type="button" onClick={scanning ? stop : start}>
          <Camera size={17} />
          {scanning ? "Parar câmera" : "Ler com câmera"}
        </button>
        <button type="button" onClick={() => fileRef.current?.click()}>
          <ImageUp size={17} /> Enviar imagem do QR
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="visually-hidden"
          aria-label="Enviar imagem do QR"
          onChange={(event) => readFile(event.target.files?.[0])}
        />
      </div>
      {scanning && (
        <div className="camera-panel">
          <video
            ref={videoRef}
            muted
            playsInline
            aria-label="Imagem da câmera para leitura do QR"
          />
          <div>
            <ScanLine size={18} /> Aponte para o QR do produto.
            <button type="button" onClick={stop}>
              <CameraOff size={16} /> Fechar câmera
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="alert" className="form-error">
          {message}
        </p>
      )}
    </div>
  );
}
