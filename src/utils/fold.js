/** Bỏ dấu tiếng Việt và hạ chữ thường, để tìm "ty do" ra "Tỵ Đô"; chữ đ/Đ không phải dấu nên đổi riêng. */
const fold = (x) => String(x ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** SQL: biểu thức cột về dạng không đ/Đ; dấu và hoa/thường đã do collation *_ai_ci lo. */
const sqlFoldD = (col) => `REPLACE(REPLACE(${col}, 'đ', 'd'), 'Đ', 'D')`;

module.exports = { fold, sqlFoldD };
