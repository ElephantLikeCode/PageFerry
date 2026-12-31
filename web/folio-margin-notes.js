function printedMarginNote(row){
  if(row&&originalCandidate(row)){
    if(row.twoLines)
      return "文字层的边界和画面有差异。两版的两行图像一致，选入后会保留原高亮框。请放大核对。";
    if(row.status==="same"){
      if(row.manuscript==="date")return "论文编号相同。首页的草稿日期更新了，摘要上方的标题、作者和选区附近的文字相符。";
      if(row.manuscript==="leaves")return "两版论文编号相同。各核过连续五页的页码和位置，选区两边的文字分别只出现一次。";
      if(row.printedPair)return "连字符在两版中都印着。按前后文从新版找回原稿，选中的整个词一致。";
    }
  }
  return "";
}
