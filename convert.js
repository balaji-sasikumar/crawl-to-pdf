const { chromium } = require("playwright");
const fs = require("fs");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  const jpgData = fs.readFileSync("extension/icon.jpg", "base64");

  await page.setContent(`
    <img id="img" src="data:image/jpeg;base64,${jpgData}" />
    <canvas id="canvas" width="128" height="128"></canvas>
    <script>
      const img = document.getElementById('img');
      img.onload = () => {
        const canvas = document.getElementById('canvas');
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, 128, 128);
        window.pngData = canvas.toDataURL('image/png');
      };
    </script>
  `);

  await page.waitForFunction("!!window.pngData");
  const pngData = await page.evaluate("window.pngData");

  const base64Data = pngData.replace(/^data:image\/png;base64,/, "");
  fs.writeFileSync("extension/icon.png", base64Data, "base64");

  await browser.close();
})();
