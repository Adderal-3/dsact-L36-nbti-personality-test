// 全局类型声明

declare global {
  interface Window {
    ns: (...args: any[]) => void;
    ds: any;
    DsUlink: any;
    dsUlink: any;
    MobileShare: any;
    onMobileShareReady: (callback: (error: any) => void) => void;
    onDsUlinkReady: (callback: (error: any) => void) => void;
    actUtils: any;
  }
}

export {};
