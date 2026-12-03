require('./jsonTool/server')
  .start()
  .catch(error => {
    if (error.code === 'EADDRINUSE') {
      console.error(`JSON Studio 启动失败：端口已被占用（EADDRINUSE）。`);
      console.error('请使用 --json-tool --port 0 自动分配空闲端口，或通过 --port <端口号> 指定其他端口。');
    } else if (error.code === 'EACCES' || error.code === 'EPERM') {
      console.error(`JSON Studio 启动失败：权限不足（${error.code}）。`);
    } else {
      console.error(`JSON Studio 启动失败：${error.message}`);
    }
    process.exitCode = 1;
  });
