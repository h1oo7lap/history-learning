export function ui14Art(title: string): string {
 const t = title.toLowerCase();
 const key = /liên hợp|asean|hội nhập|nhật bản|thế giới/.test(t) ? 'world' : /giơ.ne.vơ|đồng khởi|miền bắc|1954/.test(t) ? 'modern' : /cách mạng|độc lập|phục hưng|tây âu/.test(t) ? 'revolution' : /thăng long|văn lang|âu lạc|sông hồng|dựng nước/.test(t) ? 'heritage' : 'journey';
 return `/history/ui14/${key}.svg`;
}
