# Mopsa-WASM

A WebAssembly build of [Mopsa](https://gitlab.com/mopsa/mopsa-analyzer), a modular open-source static analyzer for C and Python, that runs in the browser or in Node.js. It is online at [mopsa.rboud.com](https://mopsa.rboud.com).

The analyzer is built with [ocaml-emcc](https://github.com/rboudrouss/ocaml-emcc), which compiles OCaml's runtime, Clang/LLVM, GMP, MPFR, Apron and Mopsa (its bytecode compiled to C) to `wasm32-unknown-emscripten`. The result is a self-contained `ocamlrun.wasm`, shipped with a React frontend.

Mopsa's bytecode is compiled to C by [c_of_ocaml](https://github.com/rboudrouss/C_of_ocaml), the default mode of ocaml-emcc, with `cps-stack: yes` in `ocaml-emcc.conf`. The compiled code recurses on the browser's own stack, about 500 KB in a worker, and OCaml 4.14's `List.map` overflows it as soon as a C file includes `<stdlib.h>`. With `cps-stack`, deep recursions continue in continuation-passing style on the heap, in every browser.

The frontend ships two backends, the full WASM build and a lighter pure-JavaScript build of the analyzer compiled with `js_of_ocaml` (see [The js_of_ocaml backend](#the-js_of_ocaml-backend)).

## Project layout

| Path             | Contents                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------- |
| `backend/wasm/`  | OCaml entry point (`mopsa_worker.ml`), JS API and Web Worker glue                                 |
| `backend/jsoo/`  | js_of_ocaml backend (worker entry point, runtime primitive stubs, JS API glue)                    |
| `frontend/`      | React app consuming the WASM module                                                               |
| `ocaml-emcc.conf`, `emcc-recipes/` | ocaml-emcc configuration (wasm32 target, clang 9, Apron and Mopsa recipes, patches of Mopsa) |
| `build/`         | Temporary build artefacts (copy of Mopsa's sources for the jsoo backend, 32-bit headers). `_build/` is reserved for dune output |
| `dist/`          | Final `.wasm`, `.js`, `.html` and `.data` outputs                                                 |
| `docker/`        | i386 Debian image, source of the Linux and CPython headers of the WASM web build                  |
| `e2e/`           | Playwright tests of the page on Chromium, Firefox and WebKit                                      |

Mopsa itself is not vendored. It is installed in the opam switch from the latest commit of [upstream](https://gitlab.com/mopsa/mopsa-analyzer)'s `main` branch (`MOPSA_REPO` and `MOPSA_BRANCH` in the Makefile), and changed by the patches in `emcc-recipes/mopsa/patches/`. They fix 31-bit integers and floating-point rounding on wasm32, and add the debug adapter requests and the JSON progress that the frontend reads. ocaml-emcc applies them to the wasm build (`PATCH_OCAML=1` in the recipe) and `make jsoo-web` to its copy of the sources. The native build in the switch stays upstream's. A patch is a unified diff whose hunks are placed by their text, so it keeps applying while upstream code moves around it. The About panel shows the upstream commit and the patches of the build (`frontend/mopsa-build.json`, written by the Makefile).

## Files and workspaces

A file outside any workspace is analysed on its own. To analyse several files together, put them in a workspace (New Workspace, or Mark as workspace on a folder). An imported folder becomes a workspace. The label beside the editor tabs says which case applies.

In a file outside any workspace, the editor underlines in orange each `#include "…"` and each `import` of a local module that would need a workspace, with a quick fix that creates one. An include or a module that Mopsa cannot find is marked with Mopsa's own message.

The Examples panel holds examples from [Try-Mopsa](https://try-mopsa.rmonat.fr/), three of them translated from Universal to C, each with the configurations to compare and the number of alarms that each one gives. An example opens apart from your files. It is not saved, and opening one of your files brings back your configuration and options. Add to my files keeps it in a workspace at the root named after the example, and so does its first edit. Their licence and changes are in `frontend/src/examples/try-mopsa/README.md`.

## Sharing

The Share button gives a link, or the HTML of an iframe that embeds the page in another site. An embed (`?embed`) shows the editor and the results, a file switcher, and a button that opens the files in Mopsa. The link carries the current file, its workspace or all files after its `#`, never uploaded, and by default the configuration and the options that differ from their defaults. Links of the first version (`#share=` of one workspace) still open.

A link with `?open=owner/repo@tag:folder` opens the C, Python and Universal sources of a GitHub repository, or of one of its folders, fetched through jsDelivr, in a workspace named after it. `open` also takes a GitHub URL or the URL of an archive (zip, tar, tar.gz, served with CORS), and can be repeated. `?file=NAME` names the file to open. The Share dialog lists the folders opened this way and can put them, or others, in a link instead of their files. A GitHub repository is pinned to its latest commit by default.

Every link opens in a temporary session. The link's files, configuration and options stay in memory, the visitor's own are left untouched, and reloading the page opens the link again as it was sent. The Temporary session badge in the top bar has Keep a copy (at the root, in one workspace, or as a download) and Back to my files. A kept folder whose name the visitor already uses for other files is renamed (`w_2/`), and so is a file at the root (`a_1.c`). Leaving the page after an edit asks for confirmation. The (i) buttons of the Share dialog explain each part, including what an embed needs.

`frontend/tests/share.mjs` tests all of this in headless Chromium against `pnpm dev`, next to `scope.mjs`, `workspaces.mjs` and `checks.mjs`. The `e2e/` suite runs on the three browser engines in CI (`.github/workflows/browsers.yml`), after each successful build of a push to `main`, or on demand.

## Prerequisites

The Makefile creates the opam switch and installs the opam packages below when they are missing (`make deps` installs them all at once). The other prerequisites are system ones.

- **An OCaml 4.14.2 opam switch**, named `4.14.2` by default (`make SWITCH=<name> ...` for another one). When it does not exist, the Makefile creates it with `ocaml-base-compiler.$(OCAML_VERSION)` (4.14.2), without selecting it.
   - `make mopsa-install` (run by the WASM targets the first time) pins and installs `mopsa` there, natively, with `OPAMKEEPBUILDDIR=true`. ocaml-emcc rebuilds its C stubs from the build directory that opam keeps. Its C parser needs a **host clang and LLVM** (`clang libclang-dev libclang-cpp-dev llvm-dev` on Debian and Ubuntu), of any version Mopsa supports.
   - For the jsoo backend, the same switch also needs `js_of_ocaml` (≥ 6.0), `js_of_ocaml-ppx`, `zarith_stubs_js` and VPL, a pure-OCaml relational domain, pinned to `https://github.com/rmonat/VPL.git` (`make jsoo-deps`).
- **[ocaml-emcc](https://github.com/rboudrouss/ocaml-emcc)**, pinned in the switch (`make ocaml-emcc-install`) unless one is in `PATH` or given with `make OCAML_EMCC=/path/to/ocaml-emcc ...`. Its clang recipe needs `cmake`, and preferably `ninja`.
- **[c_of_ocaml](https://github.com/rboudrouss/C_of_ocaml)**, which ocaml-emcc runs to compile the bytecode to C. It has no opam package. `make ocaml-emcc-install` builds it with dune from a clone in `build/` and copies it to the switch's `bin`, unless one is in `PATH` or given with `OCAML_EMCC_C_OF_OCAML=/path/to/c_of_ocaml.exe`.
- **Emscripten SDK**, with `emcc` in `PATH` (`source emsdk_env.sh`).
- **Docker**, to extract the 32-bit Linux and CPython headers preloaded in the web build (a small i386 Debian image, built by `make docker-image`).
- **Node.js and pnpm** for the React frontend. The package manager can be changed in the Makefile.

## Building

```sh
make final-web
```

This builds both backends (WASM and jsoo) and the React frontend. The first WASM build also builds ocaml-emcc's wasm runtime and C libraries in the switch (`$OPAM_SWITCH_PREFIX/emcc-sysroot`). Its clang 9 recipe takes about 15 min on 4 cores.

`make mopsa-update` rebuilds `mopsa` from the latest commit of the pinned branch (and moves a switch still pinned to the former 32-bit fork to upstream). `make ocaml-emcc-update` does the same for ocaml-emcc and c_of_ocaml. The wasm builds have ocaml-emcc rebuild Mopsa in the sysroot when its commit changes.

To build the frontend with a single backend:

```sh
make wasm-web   # WASM backend and frontend
make jsoo-web   # jsoo backend artifacts only, no frontend build
```

Step targets can also run a single stage again.

`wasm`, `wasm-node` and `jsoo-web` need no Docker. The WASM web build needs the Docker image once, to extract the 32-bit Linux and CPython headers (`make extract-32-headers`).

### Other entry points

- `make wasm` builds the standalone browser page `dist/ocamlrun.html`.
- `make wasm-node` builds `dist/node/mopsa.js` for Node.js, on the real file system, run like the native `mopsa` (see the Makefile for the clang headers to pass).
- `make wasm-web-artifacts` copies the MODULARIZE'd WASM build into `frontend/public/`, without building the frontend.
- `make jsoo-web` copies the jsoo backend into `frontend/public/` and regenerates `share.json`.
- `make jsoo-worker` builds only the jsoo worker, `build/mopsa_worker_jsoo.js`.
- `make frontend-build` runs `pnpm install` and `vite build` only.

### Hosting

`frontend/dist` is a static site. It needs two response headers, `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`, because the interactive and DAP engines use `SharedArrayBuffer`. `frontend/public/_headers` sets them on Cloudflare Pages. It also sends `Cross-Origin-Resource-Policy: cross-origin`, without which a cross-origin isolated page cannot embed the site.

Cloudflare Pages serves no file over 25 MiB, and `ocamlrun.wasm` is bigger. It is served, with `ocamlrun.data`, from an R2 bucket.

1. Create the bucket, and connect it to a custom domain (the `r2.dev` URL is rate-limited, for development only).
2. Give it a CORS policy that allows the site's origin (Settings > CORS Policy).
   ```json
   [{ "AllowedOrigins": ["https://mopsa.example.org"], "AllowedMethods": ["GET"] }]
   ```
3. Upload the two files with wrangler (`npx wrangler login` first, or `CLOUDFLARE_API_TOKEN`), build the frontend with their URL, and deploy `frontend/dist`, which no longer contains them.
   ```sh
   make wasm-r2-upload R2_BUCKET=<bucket>
   make frontend-build MOPSA_ASSETS_URL=https://wasm.example.org   # or final-web
   ```

The files go in a directory named after the hash of the build (`<bucket>/<hash>/ocamlrun.wasm`), because they must match the `ocamlrun.js` served with the page. An upload replaces nothing that a deployed page uses, and the files are cached for good. The directories of old builds stay in the bucket until deleted. The PWA caches the files on first use instead of precaching them.

The `deploy` job of `.github/workflows/build.yml` does these steps after each build of `main`. The weekly run builds and deploys only when Mopsa's commit differs from the one in the deployed `mopsa-build.json`. A push that changes only `frontend/` (except `generateShareJson.sh` and `folderToJson.cjs`, which make `share.json`), `e2e/`, `bench/`, the workflows, the README, `LICENSE` or `.gitignore` since the last build of `main` builds and deploys the frontend only, with the backends of that build (its artifact `frontend-public`, kept 90 days). A `workflow_dispatch` always builds everything. The job needs the repository secrets `CLOUDFLARE_API_TOKEN` (with R2 and Pages edit permissions) and `CLOUDFLARE_ACCOUNT_ID`.

## Cleaning

```sh
make clean              # build/, dist/, _build/ and the jsoo outputs
make clean-docker       # remove the Docker image
```

The libraries that ocaml-emcc built stay in the switch (`$OPAM_SWITCH_PREFIX/emcc-sysroot`), see `ocaml-emcc help`.

## Licence

This project is licensed under the [MIT License](LICENSE). The license covers only the code I wrote, that is the files at the root of the project and those in `docker/`, `backend/` and `frontend/`, except `frontend/public/sync-message.js`, `backend/jsoo/vpl_domain.ml` and the examples in `frontend/src/examples/try-mopsa/` (CC BY-SA 4.0).

All other code belongs to its authors and is not covered by this license. See the upstream projects (Mopsa, OCaml, LLVM/Clang, GMP, MPFR, Apron…) for their licensing terms.

## How it works

[ocaml-emcc](https://github.com/rboudrouss/ocaml-emcc) compiles the bytecode of `backend/wasm/mopsa_worker` to C with [c_of_ocaml](https://github.com/rboudrouss/C_of_ocaml), and builds OCaml's runtime with emscripten from the sources of the switch's compiler. The C stubs of every library that the bytecode links (Mopsa's own, its Clang-based C parser, zarith, mlgmpidl, apron) are rebuilt with emcc and linked statically with them into a single `ocamlrun.wasm`. It weighs about 36 MB, a third of it being the CPS versions of `cps-stack`, and keeps the name of the interpreter it replaced. Clang's resource headers, the Linux 32-bit headers and the Mopsa stubs directory are preloaded into emscripten's virtual filesystem (`ocamlrun.data`).

The C parser is Clang built for `wasm32-unknown-emscripten`, which is also its default target. The worker passes `-target-triple i686-pc-linux-gnu`, the target of the bundled i386 glibc headers, so that the sizes, alignments and macros (`__i386__`, `__linux__`) of the analysed program match them. The Target triple option overrides it.

The bytecode is the switch's 64-bit one, compiled with 31-bit integers on wasm32. `ocaml-emcc` checks that every literal fits, and the patches of Mopsa avoid the computations that would overflow (C integers are zarith values).

## The js_of_ocaml backend

`backend/jsoo/` compiles the whole analyzer to plain JavaScript with [js_of_ocaml](https://ocsigen.org/js_of_ocaml/), as the [Try-Mopsa](https://gitlab.com/rmonat/mopsa-web) page does. Most of this backend comes from Raphaël Monat's js_of_ocaml version of Mopsa. It exposes the same `mopsaJs` API and worker protocol as the WASM backend, and is used when the browser cannot run WebAssembly, or on demand with Options > Browser Compat.

It does less than the WASM backend.

- No C or cross-language analysis, since the Clang parser is a C++ library. The analyzer is configured with `--disable-c`, so only Universal and Python remain.
- Relational domains come from [VPL](https://github.com/VERIMAG-Polyhedra/VPL) ([rmonat's fork](https://github.com/rmonat/VPL)), a pure-OCaml polyhedra library, instead of Apron, a C library.
- The three engines work (`automatic`, `interactive`, `dap`), and sessions use the same `SharedArrayBuffer` stdin channel as WASM.

The analyzer is configured with `--disable-c` in a copy of the sources that opam kept when installing Mopsa, patched like the wasm build (`build/mopsa-jsoo`, copied again after `make mopsa-update` or a change of the patches). The worker is compiled against it with the host opam switch (`JSOO_SWITCH`, the same as `SWITCH` by default). js_of_ocaml gives 32-bit integers whatever the compiler, so no 32-bit toolchain is needed.

`make jsoo-web` regenerates the frontend's `share.json` from Mopsa's share directory installed in the switch. It is served to the worker at runtime, so the two backends use the same stubs and configuration presets.

## Acknowledgements

The js_of_ocaml backend reuses most of the js_of_ocaml version of Mopsa that [Raphaël Monat](https://rmonat.fr/) wrote for [Try-Mopsa](https://gitlab.com/rmonat/mopsa-web). The examples of the Examples panel come from Try-Mopsa, by Raphaël Monat and Aymane Ismail.

The OCaml-to-WASM port was first built on [Vincent Chan](https://github.com/vincentdchan)'s work on `ocaml-wasm` (August 2021), which provided the original `configure` tweaks and the libraries (`unix_lib.c`, `socketaddr.c`, `unixsupport.c`…) needed to run OCaml's runtime under emscripten.

[Binji's fork](https://github.com/binji/llvm-project) and [Binji's notes](https://gist.github.com/binji/b7541f9740c21d7c6dac95cbc9ea6fca) helped a lot to build LLVM/Clang.

[This Stack Overflow answer](https://stackoverflow.com/a/43583154) by Claude pointed to versions of MPFR and GMP that compile easily with emscripten.

## Project history

The project started as a university project for the PSTL course of the [Master's program in Software Science and Technology at Sorbonne University](https://sciences.sorbonne-universite.fr/en/formation-sciences/masters/master-informatique/parcours-stl). The first exploration with `js_of_ocaml` is in the [MOPSA analyzer js](https://gitlab.com/rboudrouss/mopsa-analyzer-js) repository, and the first WebAssembly experiments are in its `wasm` branch.

I then went on in my spare time, in [mopsa-wasm](https://github.com/rboudrouss/mopsa-wasm), which keeps the experiments, successes and failures with Emscripten and WASI. The work came together in this repository.
