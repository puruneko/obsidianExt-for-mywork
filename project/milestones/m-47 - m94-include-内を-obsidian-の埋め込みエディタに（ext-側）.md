---
id: m-47
title: "M94 include 内を Obsidian の埋め込みエディタに（ext 側）"
---

## Description

markdownEditor の口 EditorHost.createEmbeddedEditor?（M86）を ObsidianEditorHost が実装し、include の中でも外と同じ Obsidian の編集機能を使えるようにする。設計は doc-34 の 4 章。
