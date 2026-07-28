/**
 * Toolbar ile MapCanvas arasındaki tek yönlü görünüm komutları.
 * MapCanvas dinamik (ssr:false) yüklendiği için doğrudan import edilemez;
 * bu yüzden komutlar hafif bir pencere olayı üzerinden geçirilir.
 */
export const FIT_TO_SCREEN_EVENT = 'map-editor:fit-to-screen';

/**
 * Bir sonraki karede tetiklenir: proje değiştirildikten hemen sonra çağrıldığında
 * React yeni kanvas boyutlarıyla render etmiş olur, aksi halde eski ölçüye sığdırılırdı.
 */
export function requestFitToScreen(): void {
  window.requestAnimationFrame(() => {
    window.dispatchEvent(new Event(FIT_TO_SCREEN_EVENT));
  });
}
