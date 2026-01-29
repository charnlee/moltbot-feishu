# 飞书插件快速开始 🚀

## 5 分钟快速上手

### 1️⃣ 安装依赖

```bash
cd feishu
npm install
```

### 2️⃣ 构建插件

```bash
npm run build
```

这会在 `dist/` 目录生成编译后的 JavaScript 文件。

### 3️⃣ 创建飞书应用

1. 访问 [飞书开放平台](https://open.feishu.cn/)
2. 点击「创建企业自建应用」
3. 填写应用信息
4. 记录 **App ID** 和 **App Secret**

### 4️⃣ 配置应用权限

在应用后台配置以下权限：

- ✅ `im:message` - 获取与发送单聊、群组消息
- ✅ `im:message.group_at_msg` - 获取群组中所有消息
- ✅ `im:message.p2p_msg` - 读取与用户发给机器人的单聊消息

### 5️⃣ 配置 Webhook

1. 进入「事件订阅」页面
2. 设置请求地址：`https://your-domain.com/webhook/feishu`
3. 添加事件：`im.message.receive_v1`
4. 记录 **Verification Token**（可选）
5. 记录 **Encrypt Key**（可选）

### 6️⃣ 安装插件到 Moltbot

#### 方式 A：本地安装（开发）

```bash
moltbot plugins install --link /path/to/moltbot-china-plugins/feishu
```

#### 方式 B：从 NPM 安装（推荐）

```bash
# 先发布到 NPM
npm publish --access public

# 然后安装
moltbot plugins install @moltbot-china/feishu
```

### 7️⃣ 配置 Moltbot

编辑 Moltbot 配置文件（通常在 `~/.clawdbot/config.json5`）：

```json5
{
  plugins: {
    entries: {
      feishu: {
        enabled: true,
        config: {
          webhookPath: "/webhook/feishu"
        }
      }
    }
  },
  channels: {
    feishu: {
      accounts: {
        default: {
          enabled: true,
          appId: "cli_xxxxxxxxxxxx",        // 替换为你的 App ID
          appSecret: "xxxxxxxxxxxxxxxxx",    // 替换为你的 App Secret
          verificationToken: "xxxxxxxxxx",   // 可选
          encryptKey: "xxxxxxxxxxxxxxxx"     // 可选
        }
      }
    }
  },
  gateway: {
    bind: "0.0.0.0",
    port: 18789
  }
}
```

### 8️⃣ 重启 Moltbot Gateway

```bash
moltbot gateway restart
```

### 9️⃣ 验证安装

```bash
# 查看插件状态
moltbot plugins list

# 查看通道状态
moltbot channels status

# 查看详细信息
moltbot plugins info feishu
```

### 🔟 测试发送消息

```bash
moltbot message send \
  --channel feishu \
  --to "ou_xxxxxxxxxxxxxxxx" \
  --text "Hello from Moltbot!"
```

## ✅ 验证 Webhook

1. 在飞书中找到你的机器人
2. 发送一条消息："你好"
3. 查看 Moltbot 日志：

```bash
moltbot gateway logs
```

你应该看到类似的输出：

```
[Feishu] Received message from ou_xxx: 你好
```

## 🎉 完成！

现在你可以在飞书中与 AI 对话了！

## 🐛 遇到问题？

### 问题 1：机器人收不到消息

**检查清单：**
- [ ] 应用权限是否正确配置
- [ ] 事件订阅地址是否正确
- [ ] Gateway 是否有公网访问
- [ ] 防火墙是否开放端口

### 问题 2：发送消息失败

**检查清单：**
- [ ] App ID 和 App Secret 是否正确
- [ ] 应用是否已发布
- [ ] 接收者 ID 格式是否正确

### 问题 3：Webhook 验证失败

**检查清单：**
- [ ] Verification Token 是否配置正确
- [ ] Webhook 路径是否匹配
- [ ] 查看详细日志

### 查看日志

```bash
# 实时日志
moltbot gateway logs --follow

# 详细日志
moltbot gateway logs --level debug
```

## 📚 更多文档

- [完整 README](./README.md)
- [实现细节](./IMPLEMENTATION.md)
- [飞书开放平台文档](https://open.feishu.cn/document/home/index)

## 💡 提示

- 开发时使用 `npm run dev` 自动编译
- 生产环境建议启用 HTTPS
- 配置 Verification Token 提高安全性
- 定期查看日志排查问题
