# 知识卡片的手写字体

渲染时直接读本地文件，不联网。两套字体都用 SIL Open Font License 1.1，许可证原文在同目录。

| 文件 | 字体 | 用在 | 处理 |
|---|---|---|---|
| `Yozai-Regular-gb.woff2`、`Yozai-Medium-gb.woff2` | 悠哉字体 Yozai | 手写、黑板 | 截取到 GB2312 汉字、常用标点和西文，转成 woff2 |
| `LXGWMarkerGothic-gb.woff2` | 霞鹜漫黑 LXGW Marker Gothic | 马克笔的标题和小标题 | 同上 |

截取范围以外的生僻字会回退到系统字体；版面检查会报告。
