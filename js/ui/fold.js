/** Bỏ dấu tiếng Việt và hạ chữ thường, để "ty do" khớp "Tỵ Đô". Chữ đ/Đ không phải dấu nên đổi riêng.
 *  Phải cho kết quả giống src/utils/fold.js ở phía server (tests/fold.test.js đối chiếu hai bản). */
export const fold = (x) => String(x ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** Chuỗi `hay` có chứa `needle` khi không tính dấu, hoa thường và khoảng trắng thừa ở hai đầu. Ô tìm rỗng khớp mọi thứ. */
export const foldMatch = (hay, needle) => fold(hay).includes(fold(needle).trim());
