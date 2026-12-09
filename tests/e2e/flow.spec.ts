import { test, expect } from "@playwright/test";
import QRCode from "qrcode";

test("fluxo completo, validações, QR e persistência", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const mutedContrast = await page.evaluate(() => {
    const color = getComputedStyle(document.documentElement)
      .getPropertyValue("--muted")
      .trim();
    const channels = color
      .slice(1)
      .match(/../g)!
      .map((value) => parseInt(value, 16) / 255);
    const linear = channels.map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );
    const luminance =
      linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
    return 1.05 / (luminance + 0.05);
  });
  expect(mutedContrast).toBeGreaterThanOrEqual(4.5);
  await expect(page.getByText("Unidades em estoque")).toBeVisible();
  await expect(page.getByText("Nenhuma movimentação ainda")).toBeVisible();
  await page.screenshot({
    path: "test-results/screenshots/inicio-desktop.png",
    fullPage: true,
    caret: "initial",
  });

  await page.getByRole("link", { name: "Produtos", exact: true }).click();
  await page.getByRole("button", { name: /Pastilha de freio/ }).click();
  await expect(
    page.getByRole("heading", { name: "Pastilha de freio" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Novo produto" }).click();
  await page.getByLabel("Código do produto").fill("FA-007");
  await page.getByLabel("Descrição").fill("Filtro de ar");
  await page.getByRole("button", { name: "Cadastrar produto" }).click();
  await expect(
    page.getByText("Filtro de ar cadastrado com saldo zero."),
  ).toBeVisible();
  await page.getByLabel("Pesquisar produtos").fill("FA-007");
  await expect(
    page.getByRole("button", { name: /Filtro de ar/ }),
  ).toBeVisible();
  await page.getByLabel("Pesquisar produtos").fill("");
  await page.getByRole("button", { name: "Novo produto" }).click();
  await page.getByLabel("Código do produto").fill("FA-007");
  await page.getByLabel("Descrição").fill("Outro filtro");
  await page.getByRole("button", { name: "Cadastrar produto" }).click();
  await expect(page.getByText(/Este código já está cadastrado/)).toBeVisible();
  await expect(page.getByLabel("Descrição")).toHaveValue("Outro filtro");
  await page.getByRole("button", { name: "Fechar cadastro" }).click();

  const qr = await QRCode.toBuffer("rastreia:product:PF-001", {
    type: "png",
    width: 320,
  });
  await page
    .getByLabel("Enviar imagem do QR")
    .setInputFiles({ name: "pastilha.png", mimeType: "image/png", buffer: qr });
  await expect(page.getByText("Pastilha de freio localizado.")).toBeVisible();
  await expect(page.getByText("rastreia:product:PF-001")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 1120 });
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
  });
  await page.waitForFunction(() => window.scrollY === 0);
  await page.screenshot({
    path: "test-results/screenshots/produtos-desktop.png",
    caret: "initial",
  });
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.getByRole("link", { name: "Movimentações", exact: true }).click();
  await page
    .getByLabel("Produto", { exact: true })
    .selectOption({ label: "Pastilha de freio · PF-001" });
  await page.getByLabel("Quantidade").fill("5");
  await page.getByRole("button", { name: "Registrar entrada" }).click();
  await expect(
    page.getByText("Entrada de 5 unidades registrada com sucesso."),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Transferência" }).click();
  await page.getByLabel("Quantidade").fill("2");
  await page.getByLabel("Origem").selectOption("A03");
  await page.getByLabel("Destino").selectOption("B08");
  await expect(page.getByText(/Saldo disponível em A03: 5 un/)).toBeVisible();
  await page.getByRole("button", { name: "Registrar transferência" }).click();
  await expect(
    page.getByText("Transferência de 2 unidades registrada com sucesso."),
  ).toBeVisible();

  await page.getByRole("link", { name: "Produtos", exact: true }).click();
  await page.getByRole("button", { name: /Pastilha de freio/ }).click();
  await expect(page.locator(".balance-grid")).toContainText("A03");
  await expect(page.locator(".balance-grid")).toContainText("B08");
  await expect(
    page
      .locator(".balance-grid > div")
      .filter({ hasText: "A03" })
      .locator("strong"),
  ).toHaveText("3");
  await expect(
    page
      .locator(".balance-grid > div")
      .filter({ hasText: "B08" })
      .locator("strong"),
  ).toHaveText("2");
  await expect(page.locator(".total-panel strong")).toContainText("5");

  await page.getByRole("link", { name: "Histórico", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.locator("tbody")).toContainText("Operador demonstrativo");

  await page.getByRole("link", { name: "Movimentações", exact: true }).click();
  await page
    .getByLabel("Produto", { exact: true })
    .selectOption({ label: "Pastilha de freio · PF-001" });
  await page.getByRole("tab", { name: "Transferência" }).click();
  await page.getByLabel("Quantidade").fill("4");
  await page.getByLabel("Destino").selectOption("B08");
  await page.getByRole("button", { name: "Registrar transferência" }).click();
  await expect(page.getByText(/Saldo insuficiente em A03/)).toBeVisible();
  await expect(page.getByLabel("Quantidade")).toHaveValue("4");
  await page.getByLabel("Destino").selectOption("A03");
  await page.getByRole("button", { name: "Registrar transferência" }).click();
  await expect(
    page.getByText(/Origem e destino devem ser endereços diferentes/),
  ).toBeVisible();
  await page.getByRole("link", { name: "Histórico", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);

  await page.getByRole("link", { name: "Movimentações", exact: true }).click();
  await page
    .getByLabel("Produto", { exact: true })
    .selectOption({ label: "Pastilha de freio · PF-001" });
  await page.getByRole("tab", { name: "Saída" }).click();
  await page.getByLabel("Quantidade").fill("1");
  await page.getByLabel("Origem").selectOption("B08");
  await page.getByRole("button", { name: "Registrar saída" }).click();
  await expect(
    page.getByText("Saída de 1 unidade registrada com sucesso."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Histórico", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(3);
  await page.screenshot({
    path: "test-results/screenshots/historico-desktop.png",
    fullPage: true,
    caret: "initial",
  });

  const reopened = await context.newPage();
  await reopened.goto("/produtos");
  await reopened.getByRole("button", { name: /Pastilha de freio/ }).click();
  await expect(reopened.locator(".total-panel strong")).toContainText("4");
  await reopened.setViewportSize({ width: 390, height: 844 });
  expect(
    await reopened.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await reopened.screenshot({
    path: "test-results/screenshots/produtos-mobile.png",
    fullPage: true,
    caret: "initial",
  });
  await reopened.goto("/movimentacoes");
  expect(
    await reopened.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await reopened.screenshot({
    path: "test-results/screenshots/movimentacoes-mobile.png",
    fullPage: true,
    caret: "initial",
  });
});

test("cancelar a câmera durante abertura tardia encerra a captura", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const state = window as typeof window & {
      releaseCamera?: () => void;
      lateStream?: MediaStream;
    };
    navigator.mediaDevices.getUserMedia = () =>
      new Promise<MediaStream>((resolve) => {
        state.releaseCamera = () => {
          const stream = document.createElement("canvas").captureStream(1);
          state.lateStream = stream;
          resolve(stream);
        };
      });
  });
  await page.goto("/produtos");
  await page.getByRole("button", { name: "Ler com câmera" }).click();
  await page.waitForFunction(() =>
    Boolean(
      (window as typeof window & { releaseCamera?: () => void }).releaseCamera,
    ),
  );
  await page.getByRole("button", { name: "Parar câmera" }).click();
  await page.evaluate(() =>
    (
      window as typeof window & { releaseCamera?: () => void }
    ).releaseCamera?.(),
  );
  await expect(page.locator(".camera-panel")).toBeHidden();
  await page.waitForFunction(() => {
    const stream = (window as typeof window & { lateStream?: MediaStream })
      .lateStream;
    return (
      stream &&
      stream.getTracks().every((track) => track.readyState === "ended")
    );
  });

  await page.evaluate(() => {
    const state = window as typeof window & {
      releaseCamera?: () => void;
      lateStream?: MediaStream;
    };
    state.releaseCamera = undefined;
    state.lateStream = undefined;
  });
  await page.getByRole("button", { name: "Ler com câmera" }).click();
  await page.waitForFunction(() =>
    Boolean(
      (window as typeof window & { releaseCamera?: () => void }).releaseCamera,
    ),
  );
  await page.getByRole("link", { name: "Histórico", exact: true }).click();
  await page.evaluate(() =>
    (
      window as typeof window & { releaseCamera?: () => void }
    ).releaseCamera?.(),
  );
  await page.waitForFunction(() => {
    const stream = (window as typeof window & { lateStream?: MediaStream })
      .lateStream;
    return (
      stream &&
      stream.getTracks().every((track) => track.readyState === "ended")
    );
  });
});
