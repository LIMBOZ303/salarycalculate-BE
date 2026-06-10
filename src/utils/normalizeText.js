/**
 * Chuẩn hóa chuỗi tiếng Việt:
 * - Chuyển thành chữ thường
 * - Loại bỏ dấu tiếng Việt
 * - Loại bỏ khoảng trắng thừa
 */
export const normalizeText = (str) => {
  if (!str) return '';

  return str
    .toLowerCase()
    .trim()
    .replace(/à|á|ạ|ả|ã|â|ầ|ấ|ậ|ẩ|ẫ|ă|ằ|ắ|ặ|ẳ|ẵ/g, 'a')
    .replace(/è|é|ẹ|ẻ|ẽ|ê|ề|ế|ệ|ể|ễ/g, 'e')
    .replace(/ì|í|ị|ỉ|ĩ/g, 'i')
    .replace(/ò|ó|ọ|ỏ|õ|ô|ồ|ố|ộ|ổ|ỗ|ơ|ờ|ớ|ợ|ở|ỡ/g, 'o')
    .replace(/ù|ú|ụ|ủ|ũ|ư|ừ|ứ|ự|ử|ữ/g, 'u')
    .replace(/ỳ|ý|ỵ|ỷ|ỹ/g, 'y')
    .replace(/đ/g, 'd')
    .replace(/\u0300|\u0301|\u0303|\u0309|\u0323/g, '') // Huyền sắc hỏi ngã nặng
    .replace(/\u02C6|\u0306|\u031B/g, '') // Â, Ê, Ă, Ơ, Ư
    .replace(/\s+/g, ' ') // Gom nhiều khoảng trắng thành 1
    .replace(/[^\w\s\d-]/gi, ''); // Loại bỏ ký tự đặc biệt nếu cần thiết (tùy chọn)
};

export default normalizeText;
