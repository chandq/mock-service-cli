# Changelog

All notable changes to this project will be documented in this file. See [standard-version](https://github.com/conventional-changelog/standard-version) for commit guidelines.

### [4.16.2](https://github.com/chandq/mock-service-cli/compare/v4.16.1...v4.16.2) (2026-12-16)

### [4.16.1](https://github.com/chandq/mock-service-cli/compare/v4.16.0...v4.16.1) (2026-12-16)


### Bug Fixes

* **explorer:** handle percent filenames and encrypted archive previews ([0409b15](https://github.com/chandq/mock-service-cli/commit/0409b1569f073efb5ab860806dfe389eeb23808e))
* **explorer:** render archive previews as a sorted directory tree ([b3a2d17](https://github.com/chandq/mock-service-cli/commit/b3a2d17fb75dbf045868867b88a448b06542b289))
* **package:** add offline ultra tarball distribution ([c07f1f9](https://github.com/chandq/mock-service-cli/commit/c07f1f95588a9983bab72938342ee696f363c92e))

## [4.16.0](https://github.com/chandq/mock-service-cli/compare/v4.15.0...v4.16.0) (2026-12-05)


### Features

* **json-tool:** add JSON Schema and TypeScript output ([0b13aa2](https://github.com/chandq/mock-service-cli/commit/0b13aa24a0e3a678bc344b5fbe591e8123f18c0a))

## [4.15.0](https://github.com/chandq/mock-service-cli/compare/v4.14.0...v4.15.0) (2026-12-05)


### Features

* **json-tool:** use CodeMirror 6 for the JSON editor ([584e32f](https://github.com/chandq/mock-service-cli/commit/584e32fe221ab162266ef086c5eeb7df50f1edc8))


### Bug Fixes

* **json-tool:** preserve result when unescape is a no-op ([eb7020e](https://github.com/chandq/mock-service-cli/commit/eb7020ed05e5d240fb365c86bf6cef44d1ebf0b9))
* upgrade esbuild ([e4b5193](https://github.com/chandq/mock-service-cli/commit/e4b519306e01990aa5aacdd902a932481068595e))

## [4.14.0](https://github.com/chandq/mock-service-cli/compare/v4.13.1...v4.14.0) (2026-12-03)


### Features

* **json-tool:** add standalone JSON formatter and viewer ([da18a40](https://github.com/chandq/mock-service-cli/commit/da18a4070f40890047c85f7729840bec527e5b54))

### [4.13.1](https://github.com/chandq/mock-service-cli/compare/v4.13.0...v4.13.1) (2026-11-26)


### Bug Fixes

* **api-client:** raise upload and request limits ([031333c](https://github.com/chandq/mock-service-cli/commit/031333c6d7363f3b8d2a50913152a2c38e25f255))

## [4.13.0](https://github.com/chandq/mock-service-cli/compare/v4.12.0...v4.13.0) (2026-11-15)


### Features

* **archive:** improve large-archive and Node 26 support ([d61eb95](https://github.com/chandq/mock-service-cli/commit/d61eb950f47f4ad7d82561391d25b35a4244c523))

## [4.12.0](https://github.com/chandq/mock-service-cli/compare/v4.11.1...v4.12.0) (2026-11-15)


### Features

* **archive:** extract safe symlinks and fix CJK archive names ([9d02392](https://github.com/chandq/mock-service-cli/commit/9d02392b15f1076b012cba54e68b91a5e969fbd0))
* **cli:** add archive extract and create commands ([989145c](https://github.com/chandq/mock-service-cli/commit/989145c33e546841bb09a50a97277e10ac634c5b))


### Bug Fixes

* **archive:** drain aborted extraction streams before cleanup ([f8c0e9f](https://github.com/chandq/mock-service-cli/commit/f8c0e9fa1fa78deb4a65182b167b5b26b90d472b))
* ci failed under windows node 18 ([4a4c3ce](https://github.com/chandq/mock-service-cli/commit/4a4c3cee99c09d1a17a6e677edc8604d01ece004))
* **explorer:** decode multipart upload filenames from bytes ([0f4c47b](https://github.com/chandq/mock-service-cli/commit/0f4c47b6af98b394a955adab5f690187839074e4))
* **file-explorer:** not clear search when refresh under same current path ([e04fb09](https://github.com/chandq/mock-service-cli/commit/e04fb09c181ab64bdeaa128f4965f4a2f78dc136))
* increase main content width ([f177b35](https://github.com/chandq/mock-service-cli/commit/f177b35053d08c30ead8bc7f8a94b1fb1d53e5a6))

### [4.11.1](https://github.com/chandq/mock-service-cli/compare/v4.11.0...v4.11.1) (2026-11-14)


### Bug Fixes

* **api-client:** send latest form values without saving first ([942fae8](https://github.com/chandq/mock-service-cli/commit/942fae8f41db26d2a53cec40e89b976136dda077))
* default disable request header of client managed ([2140a90](https://github.com/chandq/mock-service-cli/commit/2140a9093b63be7e1380588bb87f53223a45939d))

## [4.11.0](https://github.com/chandq/mock-service-cli/compare/v4.10.0...v4.11.0) (2026-10-11)


### Features

* **api-client:** add local HTTP API workbench ([b88065b](https://github.com/chandq/mock-service-cli/commit/b88065b70d7c7b21369c5467e016944260ce668c))


### Bug Fixes

* **api-client:** compact request tabs and add title tooltips ([5961907](https://github.com/chandq/mock-service-cli/commit/59619076ed43e2d7a5c228e03c725a0684ba8d53))
* test failed under node 18 ([1e3ef67](https://github.com/chandq/mock-service-cli/commit/1e3ef67b1bef57c19647455f9eebdabb5359561c))

## [4.10.0](https://github.com/chandq/mock-service-cli/compare/v4.9.3...v4.10.0) (2026-09-15)


### Features

* invert watch/os-hidden flags to opt-in ([91b88b0](https://github.com/chandq/mock-service-cli/commit/91b88b04e2c8fa489eae6f83b8edebb2b128f2e9))

### [4.9.3](https://github.com/chandq/mock-service-cli/compare/v4.9.2...v4.9.3) (2026-09-08)


### Bug Fixes

* can not exit by ctrl+c  under windows os ([4e37e2b](https://github.com/chandq/mock-service-cli/commit/4e37e2bb64775690c5125e4ee2789f2fe165d9a6))

### [4.9.2](https://github.com/chandq/mock-service-cli/compare/v4.9.1...v4.9.2) (2026-09-07)


### Bug Fixes

* add --no-os-hidden and make Windows hidden detection async+cached ([799ab96](https://github.com/chandq/mock-service-cli/commit/799ab965b88b64e53b2e6a02abd829538e8fda0e))

### [4.9.1](https://github.com/chandq/mock-service-cli/compare/v4.9.0...v4.9.1) (2026-09-05)


### Bug Fixes

*  get all hidden content by powershell to improve perf ([77bb0cb](https://github.com/chandq/mock-service-cli/commit/77bb0cb34e7e7c18bf221650f652191cb0e1b30d))
* increase modal pop-up window width ([a0d48b6](https://github.com/chandq/mock-service-cli/commit/a0d48b6ff5faf62069d38d6393911cbd859ed757))
* **static-server:** survive EBUSY watcher errors ([76ee2ce](https://github.com/chandq/mock-service-cli/commit/76ee2ce0344cb0f5998593628064173788d5951a))

## [4.9.0](https://github.com/chandq/mock-service-cli/compare/v4.8.0...v4.9.0) (2026-09-04)


### Features

* **server:** improve cross-platform file visibility and static watching ([2c13152](https://github.com/chandq/mock-service-cli/commit/2c1315264723ca5a746baa50745d9cfe858c5bba))


### Bug Fixes

* ensure verify hidden content under windows os ([0d96b94](https://github.com/chandq/mock-service-cli/commit/0d96b94e59ad3f692d14771077e18f0c4e02696d))
* **explorer:** ignore explorer.exe exitcode when opening in file manager ([9bfdb3f](https://github.com/chandq/mock-service-cli/commit/9bfdb3f6356db68cb9ae7e363874bd3bb611be9c))

## [4.8.0](https://github.com/chandq/mock-service-cli/compare/v4.7.0...v4.8.0) (2026-09-02)


### Features

* support Homebrew, Scoop and Nix installs ([01808f5](https://github.com/chandq/mock-service-cli/commit/01808f5b4dccf768da10823793eaa0a674a94bc0))

## [4.7.0](https://github.com/chandq/mock-service-cli/compare/v4.6.0...v4.7.0) (2026-08-07)


### Features

* add optional request headers's settings ([b8e91dd](https://github.com/chandq/mock-service-cli/commit/b8e91ddc41e90ab472b5267b2063683196cb05eb))


### Bug Fixes

* Fix the issue of port still being occupied after Ctrl+C ([284c634](https://github.com/chandq/mock-service-cli/commit/284c63453a700f702f683c1d48f824006f8eab71))

## [4.6.0](https://github.com/chandq/mock-service-cli/compare/v4.5.1...v4.6.0) (2026-07-31)


### Features

* add mount static applications with full-path proxy routing and CLI SPA fallback support ([d711e7c](https://github.com/chandq/mock-service-cli/commit/d711e7c59001b211e7927d73d42ed86a8e20536e))

### [4.5.1](https://github.com/chandq/mock-service-cli/compare/v4.5.0...v4.5.1) (2026-07-30)


### Bug Fixes

* issue of save wrong path in explorer mode ([0d77ab9](https://github.com/chandq/mock-service-cli/commit/0d77ab983b4a619ceeafb9be766fdbdb3d209c47))
* sometimes not show explorer favicon ([42ef430](https://github.com/chandq/mock-service-cli/commit/42ef43056a85ed2a0acaaf4024710a1057674d96))

## [4.5.0](https://github.com/chandq/mock-service-cli/compare/v4.4.0...v4.5.0) (2026-07-30)


### Features

* add archive editions and improve static server experience ([723044c](https://github.com/chandq/mock-service-cli/commit/723044c921e8f8533203d000fff0660f87e0917d))
* display page icon ([9c146e6](https://github.com/chandq/mock-service-cli/commit/9c146e6a6875e32f81e789ee5c62a4038c55e5a2))


### Bug Fixes

* bfcache resume to reload page ([d8c43d9](https://github.com/chandq/mock-service-cli/commit/d8c43d91ed4de7098ee77e25ec4d96032b4816f1))
* increase upload's file size ([49d4198](https://github.com/chandq/mock-service-cli/commit/49d4198f6fbea427a330f17b6a8b95373d1176eb))
* optimize limit of upload folders ([8b5608d](https://github.com/chandq/mock-service-cli/commit/8b5608dd11d4ed9c7ca47b3fa53886dfb3b5b12e))
* upgrade eslint to v9, improve uncompress tip content ([b3b280e](https://github.com/chandq/mock-service-cli/commit/b3b280e2df046127e56d1625cb23eb77b0685f38))

## [4.4.0](https://github.com/chandq/mock-service-cli/compare/v4.3.2...v4.4.0) (2026-07-28)


### Features

* add explorer uploads auth and host allowlists ([dd3284b](https://github.com/chandq/mock-service-cli/commit/dd3284b777a893a850a185242617c958f0d63390))

### [4.3.2](https://github.com/chandq/mock-service-cli/compare/v4.3.1...v4.3.2) (2026-07-27)


### Bug Fixes

* damage issue of download less than 1 MB file ([d967122](https://github.com/chandq/mock-service-cli/commit/d9671228c0145ce485df0c080640bf065cdd52dc))
* default not display hidden files ([48a3193](https://github.com/chandq/mock-service-cli/commit/48a319358f1f3c133e4f4baf3dea335edf90a4be))

### [4.3.1](https://github.com/chandq/mock-service-cli/compare/v4.3.0...v4.3.1) (2026-07-25)


### Bug Fixes

* highlight more button click effects ([187982c](https://github.com/chandq/mock-service-cli/commit/187982c0e1ee11b55f0def1cc71cb58b23705016))

## [4.3.0](https://github.com/chandq/mock-service-cli/compare/v4.2.0...v4.3.0) (2026-07-25)


### Features

* optimize file explorer performance and security ([09b274f](https://github.com/chandq/mock-service-cli/commit/09b274f4b24f726104000d68a9166d0ba1f714f2))

## [4.2.0](https://github.com/chandq/mock-service-cli/compare/v4.1.0...v4.2.0) (2026-07-17)


### Features

* add deletion function ([73d4e06](https://github.com/chandq/mock-service-cli/commit/73d4e067f0461f0faf879766e36af089ae3006dc))
* add functions for create new folder, create new file, batch delete ([89b0b50](https://github.com/chandq/mock-service-cli/commit/89b0b5028da01b3520bc0ec79820703372d72864))
* add switch button to toggle enable edit mode, improve support cross platform ([fc42d00](https://github.com/chandq/mock-service-cli/commit/fc42d00104f05594649cd8c201aeb1ac739dcf3f))

## [4.1.0](https://github.com/chandq/mock-service-cli/compare/v4.0.0...v4.1.0) (2026-07-17)


### Features

* upgrade express、esbuild and so on to reduce package size, support node least version 18 ([6bdcfc9](https://github.com/chandq/mock-service-cli/commit/6bdcfc97c27b5fadf48f74bcb4987e8bcd7a30e6))

## [4.0.0](https://github.com/chandq/mock-service-cli/compare/v3.7.0...v4.0.0) (2026-07-17)


### ⚠ BREAKING CHANGES

* add build before publish, reduce prod deps to improve performance

### Features

* add build before publish, reduce prod deps to improve performance ([68e4be0](https://github.com/chandq/mock-service-cli/commit/68e4be078c302117b3a8428aae68c6e3970cd068))

## [3.7.0](https://github.com/chandq/mock-service-cli/compare/v3.6.5...v3.7.0) (2026-07-17)


### Features

* show total file size, support  toggle show file birthtime ([19ed5cf](https://github.com/chandq/mock-service-cli/commit/19ed5cfabd2ba91ca852c84963b8d4753ca89b0d))

### [3.6.5](https://github.com/chandq/mock-service-cli/compare/v3.6.4...v3.6.5) (2026-06-20)

### [3.6.4](https://github.com/chandq/mock-service-cli/compare/v3.6.3...v3.6.4) (2026-04-18)


### Bug Fixes

* optimize list style ([71da6cf](https://github.com/chandq/mock-service-cli/commit/71da6cfd2910e3874e2494ebc13f3c614d8fef30))

### [3.6.3](https://github.com/chandq/mock-service-cli/compare/v3.6.2...v3.6.3) (2026-03-16)


### Bug Fixes

* solved issue of only access root directory when use fileExplorer mode ([c73c8ba](https://github.com/chandq/mock-service-cli/commit/c73c8ba7ceed0718d3de00224876604671b07dbf))

### [3.6.2](https://github.com/chandq/mock-service-cli/compare/v3.6.1...v3.6.2) (2026-03-16)


### Bug Fixes

* improve ui, sure to display all directory normally, add render html content ([6ce1f4e](https://github.com/chandq/mock-service-cli/commit/6ce1f4e77f381b80a1c74c3b6fbf0b09da55630b))

### [3.6.1](https://github.com/chandq/mock-service-cli/compare/v3.6.0...v3.6.1) (2026-03-15)

## [3.6.0](https://github.com/chandq/mock-service-cli/compare/v3.5.0...v3.6.0) (2026-03-15)


### Features

* add copy function for pure text ([215a537](https://github.com/chandq/mock-service-cli/commit/215a53748b8aa585984aaefd52caa30db950c986))

## [3.5.0](https://github.com/chandq/mock-service-cli/compare/v3.4.0...v3.5.0) (2026-03-15)


### Features

* add function for File Explorer ([c202444](https://github.com/chandq/mock-service-cli/commit/c202444782b238a38e8a30a8671524b59bd3148d))
* add functions of refresh, show/hide hidden file, copy relative path, open file/dir in filesystem ([6657d7b](https://github.com/chandq/mock-service-cli/commit/6657d7bf8ac498459cbaec52d34940418529e5d1))
* support fuzzy search and sort by createTime/fileSize/fileName ([7521fb1](https://github.com/chandq/mock-service-cli/commit/7521fb10310564721d00aa9802ae6fad825fe25a))

## [3.4.0](https://github.com/chandq/mock-service-cli/compare/v3.3.6...v3.4.0) (2026-03-15)


### Features

* support generate api doc html and open in browser ([aee3e5a](https://github.com/chandq/mock-service-cli/commit/aee3e5a2fbd88a782a3a8b0ec3f5e59d5f8e03da))

### [3.3.6](https://github.com/chandq/mock-service-cli/compare/v3.3.5...v3.3.6) (2025-11-01)


### Bug Fixes

* can not match route when req path includes .json suffix ([760305a](https://github.com/chandq/mock-service-cli/commit/760305a588d25984b870bb771641152a656157d4))

### [3.3.5](https://github.com/chandq/mock-service-cli/compare/v3.3.4...v3.3.5) (2025-07-29)


### Bug Fixes

* improve readme ([f5f04ae](https://github.com/chandq/mock-service-cli/commit/f5f04aecba649a228094af333453d6baede29a59))

### [3.3.4](https://github.com/chandq/mock-service-cli/compare/v3.3.3...v3.3.4) (2025-07-29)


### Features

* optionally add response headers when start Mock/Web/Static Server ([2413314](https://github.com/chandq/mock-service-cli/commit/2413314fbd2914a453a19af4182f966466ab3028))


### Bug Fixes

* support to set response headers for static server ([9673032](https://github.com/chandq/mock-service-cli/commit/9673032431e4f6a275f229544dda71958c542d63))

### [3.3.3](https://github.com/chandq/mock-service-cli/compare/v3.3.2...v3.3.3) (2025-06-15)


### Bug Fixes

* allow not start mock serve when use web serve ([bd6875e](https://github.com/chandq/mock-service-cli/commit/bd6875e174777130b0ffc7d5037b2b020d48427f))

### [3.3.2](https://github.com/chandq/mock-service-cli/compare/v3.3.1...v3.3.2) (2025-06-15)

### [3.3.1](https://github.com/chandq/mock-service-cli/compare/v3.3.0...v3.3.1) (2024-01-16)


### Bug Fixes

* issue of unrecognized cjs file ([79f3feb](https://github.com/chandq/mock-service-cli/commit/79f3feb3173192503664b01d342fcf04d3c50f29))

## [3.3.0](https://github.com/chandq/mock-service-cli/compare/v3.2.7...v3.3.0) (2023-12-03)


### Features

* add Static Server ([d9574e3](https://github.com/chandq/mock-service-cli/commit/d9574e3b6b696ca7646025db05e7aba6a449ac8a))

### [3.2.7](https://github.com/chandq/mock-service-cli/compare/v3.2.6...v3.2.7) (2023-09-04)

### [3.2.6](https://github.com/chandq/mock-service-cli/compare/v3.2.5...v3.2.6) (2023-09-04)

### [3.2.5](https://github.com/chandq/mock-service-cli/compare/v3.2.4...v3.2.5) (2023-09-04)

### [3.2.4](https://github.com/chandq/mock-service-cli/compare/v3.2.3...v3.2.4) (2023-09-04)

### [3.2.3](https://github.com/chandq/mock-service-cli/compare/v3.2.2...v3.2.3) (2023-09-04)

### [3.2.2](https://github.com/chandq/mock-service-cli/compare/v3.2.1...v3.2.2) (2023-09-04)

### [3.2.1](https://github.com/chandq/mock-service-cli/compare/v3.2.0...v3.2.1) (2023-09-04)


### Bug Fixes

* downgrade husky to 4 ([2242a15](https://github.com/chandq/mock-service-cli/commit/2242a157f611d47d9d34a49bb219b4968fdad411))
* publish issue ([d806b42](https://github.com/chandq/mock-service-cli/commit/d806b4246be4c9ec5e33c15b6ed11cfebadf50ae))
* **publish:** issue of execute github workflow ([4180b16](https://github.com/chandq/mock-service-cli/commit/4180b16be86a3e0177d5b0574e0f2924802be08e))
* remove prepare cli args ([6ca6508](https://github.com/chandq/mock-service-cli/commit/6ca650894c15986089a6fc6436687d9c3a36a9e7))
* use yarn ([b6aafdd](https://github.com/chandq/mock-service-cli/commit/b6aafdd8f8bc7db84efa3201bbae5713862fc699))

## [3.2.0](https://github.com/chandq/mock-service-cli/compare/v3.1.8...v3.2.0) (2023-09-03)


### Bug Fixes

* **publish:** use pnpm, update github workflow ([130ea18](https://github.com/chandq/mock-service-cli/commit/130ea183cf70ffabcd36e2df3d37356130b32850))

### [3.1.7](https://github.com/chandq/mock-service-cli/compare/v3.1.6...v3.1.7) (2023-04-09)


### Bug Fixes

* 美化终端打印 ([0ee5753](https://github.com/chandq/mock-service-cli/commit/0ee57535036af45452f27d687a53fddf986ea93d))

### [3.1.6](https://github.com/chandq/mock-service-cli/compare/v3.1.5...v3.1.6) (2023-04-09)

### [3.1.5](https://github.com/chandq/mock-service-cli/compare/v3.1.4...v3.1.5) (2023-04-08)


### Bug Fixes

* 优化打印内容的样式 ([3156032](https://github.com/chandq/mock-service-cli/commit/3156032a4ce596cabd9c40e7103a732060d01d52))

### [3.1.4](https://github.com/chandq/mock-service-cli/compare/v3.1.3...v3.1.4) (2023-04-08)


### Bug Fixes

* 捕获单文件解析失败，不影响服务启动 ([9b80960](https://github.com/chandq/mock-service-cli/commit/9b80960cb933e15c352070568df57c595ab0ac78))

### [3.1.3](https://github.com/chandq/mock-service-cli/compare/v3.1.2...v3.1.3) (2022-09-23)


### Bug Fixes

* support rewrite proxy request url prefix ([621a2c5](https://github.com/chandq/mock-service-cli/commit/621a2c530f4003d7e29023a69bc22335e76a39c3))

### [3.1.2](https://github.com/chandq/mock-service-cli/compare/v3.1.1...v3.1.2) (2022-08-07)

### [3.1.1](https://github.com/chandq/mock-service-cli/compare/v3.1.0...v3.1.1) (2022-07-25)


### Bug Fixes

* node 18下chalk丢失问题 ([fb80d8d](https://github.com/chandq/mock-service-cli/commit/fb80d8d94feee8d3177b69a2c4509a390880bd56))
* update some npm version for security ([f0aa1df](https://github.com/chandq/mock-service-cli/commit/f0aa1dfa51f36bde693b0da12bec2b653b1b6003))

## [3.1.0](https://github.com/chandq/mock-service-cli/compare/v3.0.0...v3.1.0) (2022-04-27)


### Features

* **web-proxy:** proxy配置项支持文件和命令行参数字符串两种 ([ee1ce1f](https://github.com/chandq/mock-service-cli/commit/ee1ce1fbefa5ce9b3c074192d2d9893a4414d346))

## [3.0.0](https://github.com/chandq/mock-service-cli/compare/v2.5.1...v3.0.0) (2022-04-27)


### Features

* add web server and request proxy ([e5be340](https://github.com/chandq/mock-service-cli/commit/e5be340940042eb05e2e5cb9d2fcc6f8316052d5))

### [2.5.1](https://github.com/chandq/mock-service-cli/compare/v2.5.0...v2.5.1) (2022-04-25)

## [2.5.0](https://github.com/chandq/mock-service-cli/compare/v2.4.0...v2.5.0) (2022-04-25)


### Features

* **cors:** 支持cors-origin,cors-headers跨域配置 ([c2d2872](https://github.com/chandq/mock-service-cli/commit/c2d28723d047139a5165190b4ba197f46470f72f))
* 缓存mock统计信息 ([1ee87cd](https://github.com/chandq/mock-service-cli/commit/1ee87cd041e68b9f17b64e9e3cb906681cb855fc))


### Bug Fixes

* 修复无法同时保留相同url不同请求类型的响应数据 ([90326dc](https://github.com/chandq/mock-service-cli/commit/90326dc556760eb81efadd76b031366452c95d2b))

### [2.4.3](https://github.com/chandq/mock-service-cli/compare/v2.4.2...v2.4.3) (2022-01-20)

### [2.4.2](https://github.com/chandq/mock-service-cli/compare/v2.4.1...v2.4.2) (2022-01-07)


### Features

* 缓存mock统计信息 ([1ee87cd](https://github.com/chandq/mock-service-cli/commit/1ee87cd041e68b9f17b64e9e3cb906681cb855fc))

### [2.4.1](https://github.com/chandq/mock-service-cli/compare/v2.4.0...v2.4.1) (2022-01-06)


### Bug Fixes

* 修复无法同时保留相同url不同请求类型的响应数据 ([90326dc](https://github.com/chandq/mock-service-cli/commit/90326dc556760eb81efadd76b031366452c95d2b))

## [2.4.0](https://github.com/chandq/mock-service-cli/compare/v2.3.2...v2.4.0) (2022-01-05)


### Features

* 增加异步任务队列，移出不必要模块 ([c7f3608](https://github.com/chandq/mock-service-cli/commit/c7f3608e4d0185434154d6f8d84889f281147022))

### [2.3.2](https://github.com/chandq/mock-service-cli/compare/v2.3.1...v2.3.2) (2022-01-02)


### Bug Fixes

* be sure to write file successfully ([55415e3](https://github.com/chandq/mock-service-cli/commit/55415e387af4d8232db2bede0a51dad1dca474b3))

### [2.3.1](https://github.com/chandq/mock-service-cli/compare/v2.2.0...v2.3.1) (2022-01-01)


### Bug Fixes

* issue of execute unit test case failed ([69f4609](https://github.com/chandq/mock-service-cli/commit/69f46099ed5b26de5d4cca523c56afcbf4db5f2c))

## [2.2.0](https://github.com/chandq/mock-service-cli/compare/v2.1.1...v2.2.0) (2021-12-31)


### Features

* 丰富日志工具函数 ([4dcd69c](https://github.com/chandq/mock-service-cli/commit/4dcd69c6400f65aaf77ea4a2923c9900d5954d09))
* 监听文件变化和写文件互斥执行 ([cfeab8e](https://github.com/chandq/mock-service-cli/commit/cfeab8ede05573974125a9fa91f1db6afa8a898d))
* record operation log ([42b74d8](https://github.com/chandq/mock-service-cli/commit/42b74d8be0e694600c999490d3fe93bfb3620051))


### Bug Fixes

* issue of write large file failed ([d1c470d](https://github.com/chandq/mock-service-cli/commit/d1c470daf9829916016b73993b114fc5ffe3c985))

### [2.1.1](https://github.com/chandq/mock-service-cli/compare/v2.1.0...v2.1.1) (2021-12-30)


### Bug Fixes

* issue of  friendly show error tip ([e9822c2](https://github.com/chandq/mock-service-cli/commit/e9822c2038ad411d91a170af33e7541e266ca8e6))
* issue of empty file content ([3949e00](https://github.com/chandq/mock-service-cli/commit/3949e00a46b4555bc08ec8564221cc230c780dcb))

## [2.1.0](https://github.com/chandq/mock-service-cli/compare/v2.0.5...v2.1.0) (2021-12-30)


### Features

* 根据命令行参数决定是否 打印api统计信息 ([0e838db](https://github.com/chandq/mock-service-cli/commit/0e838db7820fd096163d14eb87abbd9b852b6a0e))
* add arguments description ([097b373](https://github.com/chandq/mock-service-cli/commit/097b3733a1da0b43dae6b50080d270323b92f0d2))


### Bug Fixes

* issue of comment typo ([85297a5](https://github.com/chandq/mock-service-cli/commit/85297a5895fd7c0446ee8b90a58ebed90a02e9e7))
* issue of maybe write content to file failed ([8ed910b](https://github.com/chandq/mock-service-cli/commit/8ed910b1e9687cae46ad6bdab641db0c305c83fb))
* socket connection show datetime ([c6db3b4](https://github.com/chandq/mock-service-cli/commit/c6db3b47a2370dc1c9aba5495dbb6606c20eb0c9))

### [2.0.5](https://github.com/chandq/mock-service-cli/compare/v2.0.4...v2.0.5) (2021-12-28)


### Bug Fixes

* validate func parameter to avoid exception ([32e4d28](https://github.com/chandq/mock-service-cli/commit/32e4d28114a4907352491e16829d37345fbab9d9))

### [2.0.4](https://github.com/chandq/mock-service-cli/compare/v2.0.3...v2.0.4) (2021-12-27)


### Bug Fixes

* get valid api url for route ([8770751](https://github.com/chandq/mock-service-cli/commit/877075107ea60244a52e345f37b7df855752d5f6))

### [2.0.3](https://github.com/chandq/mock-service-cli/compare/v2.0.2...v2.0.3) (2021-12-27)


### Bug Fixes

* convert windows file path to api url ([1f15b33](https://github.com/chandq/mock-service-cli/commit/1f15b334ab5374bc102e5e11fbfaae994569bca5))

### [2.0.2](https://github.com/chandq/mock-service-cli/compare/v2.0.1...v2.0.2) (2021-12-27)


### Bug Fixes

* issue of convert path ([5276488](https://github.com/chandq/mock-service-cli/commit/527648866f20fd25b5df0dc55b3898d7e7a1ad2c))

### [2.0.1](https://github.com/chandq/mock-service-cli/compare/v2.0.0...v2.0.1) (2021-12-27)


### Bug Fixes

* issue of executed failed under windows ([e160753](https://github.com/chandq/mock-service-cli/commit/e16075307e9fec8efcce464004b0881884f68ab8))

## [2.0.0](https://github.com/chandq/mock-service-cli/compare/v1.2.1...v2.0.0) (2021-12-25)


### Features

* 新增根据api自动生成mock文件、获取mock统计数据的工具函数 ([b22cb6f](https://github.com/chandq/mock-service-cli/commit/b22cb6fa15787a1343ec6d11606d2a59a670171b))
* add c/s communication base on  socket.io ([d0ce542](https://github.com/chandq/mock-service-cli/commit/d0ce5422ece5f7c36d6e74f06620b54096e84f73))
* add hasMockApi function ([e14231b](https://github.com/chandq/mock-service-cli/commit/e14231b8385835b59f4e0960b37b4379e4853155))
* add mock-dir-stat mock-file-stat  event ([8d8b1fa](https://github.com/chandq/mock-service-cli/commit/8d8b1faf130c84fe35bf205e68ca9634ee8ff767))


### Bug Fixes

* logical judge issue ([1e40b13](https://github.com/chandq/mock-service-cli/commit/1e40b134cfcbfd908346ed701cfd18c39502153b))
* mock-list.json未及时更新的问题 ([4bb42f5](https://github.com/chandq/mock-service-cli/commit/4bb42f506ca1bab6958554ba6043a721bc296555))

### [1.2.1](https://github.com/chandq/mock-service-cli/compare/v1.2.0...v1.2.1) (2021-11-28)

## [1.2.0](https://github.com/chandq/mock-service-cli/compare/v1.1.1...v1.2.0) (2021-11-27)


### Features

* 支持除get请求之外的其他所有常用类型 ([a1bd549](https://github.com/chandq/mock-service-cli/commit/a1bd549e24da958178a3b1244c4b2f472dfcc643))

### [1.1.1](https://github.com/chandq/mock-service-cli/compare/v1.1.0...v1.1.1) (2021-10-27)

## [1.1.0](https://github.com/chandq/mock-service-cli/compare/v1.0.2...v1.1.0) (2021-10-27)

### [1.0.2](https://github.com/chandq/mock-service-cli/compare/v1.0.1...v1.0.2) (2021-10-26)


### Bug Fixes

* recursively through subdirectories ([d11813c](https://github.com/chandq/mock-service-cli/commit/d11813c48175550c6592e52f2fd1abe1c63f8203))

### [1.0.1](https://github.com/chandq/mock-service-cli/compare/v1.0.0...v1.0.1) (2021-10-25)

## [1.0.0](https://github.com/chandq/mock-service-cli/compare/v0.2.1...v1.0.0) (2021-10-25)


### Bug Fixes

* default mock directory issue ([064cd90](https://github.com/chandq/mock-service-cli/commit/064cd903cbc891eaa068ac3c38606e37ec529257))
* make silent argument take effect ([5aa472b](https://github.com/chandq/mock-service-cli/commit/5aa472b34cee4b93683a3cc282bba0b9ad52048e))

### [0.2.1](https://github.com/chandq/mock-service-cli/compare/v0.1.1...v0.2.1) (2021-10-22)


### Bug Fixes

* 纠正devDep和deps的包分类 ([25cf330](https://github.com/chandq/mock-service-cli/commit/25cf3308337220210a2daccaf9d09444eddb1b24))

## [0.2.0](https://github.com/chandq/mock-service-cli/compare/v0.1.1...v0.2.0) (2021-10-22)


### Bug Fixes

* 纠正devDep和deps的包分类 ([25cf330](https://github.com/chandq/mock-service-cli/commit/25cf3308337220210a2daccaf9d09444eddb1b24))

### [0.1.1](https://github.com/chandq/mock-service-cli/compare/v0.1.0...v0.1.1) (2021-10-22)

## 0.1.0 (2021-10-22)


### Features

* initial commit ([c8c8a1a](https://github.com/chandq/mock-service-cli/commit/c8c8a1a8268eab16411a2d1d6b0ee90e8de4cb35))
