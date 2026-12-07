"use strict";

const downloadsUrl = new URL("./downloads/", document.baseURI);
fetch(new URL("release.json", downloadsUrl))
  .then((response) => response.ok ? response.json() : null)
  .then((manifest) => {
    const release = manifest?.release;
    if (!release || !/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/.test(release.version) ||
        !/^[a-f0-9]{64}$/.test(release.sha256)) return;
    const filename = `HLRD-SAFE-Local-v${release.version}.zip`;
    const links = document.querySelector("#release-links");
    for (const [label, file] of [[`Download v${release.version} (ZIP)`, filename], ["SHA-256 checksum", filename + ".sha256"]]) {
      const link = document.createElement("a");
      link.href = new URL(file, downloadsUrl);
      link.textContent = label;
      link.download = "";
      links.append(link);
    }
    document.querySelector("#release-pending").hidden = true;
    document.querySelector("#release-status").textContent = "Extract the ZIP and follow its README to launch the local app.";
    links.hidden = false;
  })
  .catch(() => {});
