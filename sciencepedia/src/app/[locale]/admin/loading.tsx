import { AdminLoading } from "@/components/route-loading";

/** Tải cấp route cho khu quản trị (audit P2-6): khung bảng thay khung
 *  thẻ bài của boundary gốc. Nằm trong layout admin nên thanh bên giữ
 *  nguyên trong lúc chờ. */
export default function Loading() {
  return <AdminLoading />;
}
