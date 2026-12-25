import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useState, useMemo } from "react";
import { Plus } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { MobileNav } from "@/components/MobileNav";
import { AppBackButton } from "@/components/AppBackButton";
import { PRODUCT_STATUSES, PRODUCT_STATUS_ORDER, formatProductDateLabel, type Product } from "@/lib/productData";
import { useDataStore } from "@/lib/dataStore";
import { ProductCard } from "@/components/products/ProductCard";
import { CreateProductModal } from "@/components/products/CreateProductModal";
import { EditProductModal } from "@/components/products/EditProductModal";
import { ContentMultiDropdown } from "@/components/content/ContentMultiDropdown";
import { ProductTypeIcon } from "@/components/products/ProductTypeIcon";

const Products = () => {
  const [params,setParams]=useSearchParams();
  const { products, addProduct, updateProduct, productTypes, addProductType, deleteProductType, formats, addFormat, deleteFormat } = useDataStore();
  const location = useLocation();
  const navigate = useNavigate();
  const showCreate = params.get('action') === 'new-product';
  const editing = products.find(product => String(product.id) === params.get('product'));

  function openProduct(product?: Product) {
    const next = new URLSearchParams(params);
    if (product) next.set('product', String(product.id));
    else next.set('action', 'new-product');
    setParams(next, { state: { productParent: location.key }, preventScrollReset: true });
  }

  function closeProduct() {
    if (location.state?.productParent) { navigate(-1); return; }
    const next = new URLSearchParams(params);
    next.delete('product');
    if (showCreate) next.delete('action');
    setParams(next, { replace: true, preventScrollReset: true });
  }
  const [typeFilters, setTypeFilters] = useState<string[]>([]);
  const [formatFilters, setFormatFilters] = useState<string[]>([]);
  const [statusFilters, setStatusFilters] = useState<string[]>([]);

  const filtered = useMemo(() => {
    let arr = [...products];
    if (typeFilters.length > 0) arr = arr.filter((p) => typeFilters.includes(p.typeId));
    if (formatFilters.length > 0) arr = arr.filter((p) => p.format && formatFilters.includes(p.format));
    if (statusFilters.length > 0) arr = arr.filter((p) => statusFilters.includes(p.status));
    arr.sort((a, b) => (b.createdDate || "").localeCompare(a.createdDate || ""));
    return arr;
  }, [products, typeFilters, formatFilters, statusFilters]);

  const grouped = useMemo(() => {
    const groups: { date: string; label: string; items: Product[] }[] = [];
    let currentDate: string | null = null;
    filtered.forEach((p) => {
      const d = p.createdDate || "";
      if (d !== currentDate) {
        currentDate = d;
        groups.push({ date: d, label: formatProductDateLabel(d), items: [] });
      }
      groups[groups.length - 1].items.push(p);
    });
    return groups;
  }, [filtered]);

  // Filter options
  const typeOptions = useMemo(() => {
    const counts: Record<string, number> = {};
    products.forEach((p) => { counts[p.typeId] = (counts[p.typeId] || 0) + 1; });
    return productTypes.filter((t) => counts[t.id]).map((t) => ({
      value: t.id, label: t.label, iconNode: <ProductTypeIcon typeId={t.id} size={15} />, count: counts[t.id],
    }));
  }, [products, productTypes]);

  const formatOptions = useMemo(() => {
    const counts: Record<string, number> = {};
    products.forEach((p) => { if (p.format) counts[p.format] = (counts[p.format] || 0) + 1; });
    return Object.entries(counts).map(([f, n]) => ({ value: f, label: f, count: n }));
  }, [products]);

  const statusOptions = useMemo(() => {
    const counts: Record<string, number> = {};
    products.forEach((p) => { counts[p.status] = (counts[p.status] || 0) + 1; });
    return PRODUCT_STATUS_ORDER.filter((k) => counts[k]).map((k) => ({
      value: k, label: PRODUCT_STATUSES[k].label, dot: PRODUCT_STATUSES[k].color, count: counts[k],
    }));
  }, [products]);

  const handleCreate = (data: { name: string; typeId: string; format: string; price: string; currency: string; description: string; link: string }) => {
    addProduct(data);
  };

  const handleSave = (updated: Product) => {
    updateProduct(updated);
  };

  const handleAddFormat = (f: string) => {
    addFormat(f);
  };

  const handleDeleteFormat = (f: string) => {
    deleteFormat(f);
    setFormatFilters((prev) => prev.filter((v) => v !== f));
  };

  const hasFilters = typeFilters.length > 0 || formatFilters.length > 0 || statusFilters.length > 0;

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <div className="hidden md:block">
          <AppSidebar />
        </div>

        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <header className="sticky top-0 z-50 surface-glass border-b border-border">
            <div className="w-full px-4 md:px-6 max-w-[1400px] mx-auto">
              <div className="flex items-center justify-between h-14 md:h-16">
                <div className="flex items-center gap-3">
                  <SidebarTrigger className="hidden md:flex" />
                  <AppBackButton />
                  <div className="flex items-baseline gap-2">
                    <h1 className="kk-page-title text-[15px] md:text-base font-semibold text-foreground tracking-tight">
                      Продукты
                    </h1>
                    <span className="text-[13px] text-muted-foreground">
                      / Карточки · {products.length}
                    </span>
                  </div>
                </div>
                <button
                  aria-label="Новый продукт"
                  onClick={() => openProduct()}
                  className="inline-flex h-10 w-10 sm:h-auto sm:w-auto items-center justify-center sm:justify-start gap-1.5 px-0 sm:px-4 sm:py-2 rounded-[7px] bg-primary text-primary-foreground text-[13px] font-medium hover:bg-primary/90 transition-colors shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Новый продукт</span>
                </button>
              </div>
            </div>
          </header>

          {/* Content */}
          <main className="flex-1 w-full mx-auto py-4 md:py-6 px-4 md:px-6 pb-20 md:pb-6 max-w-[1400px]">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {([['active','Активные'],['draft','Черновики'],['paused','На паузе'],['archived','Архив']] as const).map(([value,label])=>{
                const count=products.filter(p=>p.status===value).length
                const on=statusFilters.length===1&&statusFilters[0]===value
                return count>0?<button key={value} aria-pressed={on} onClick={()=>setStatusFilters(on?[]:[value])} className={'rounded-full border px-3 py-2 text-xs font-semibold '+(on?'bg-primary text-primary-foreground':'bg-card text-foreground')}>{label} · {count}</button>:null
              })}
            </div>
            {/* Filters */}
            <div className="flex gap-1.5 mb-3 items-center overflow-visible">
              <ContentMultiDropdown
                values={typeFilters}
                onChange={setTypeFilters}
                options={typeOptions}
                placeholder="Тип"
                width={66}
              />
              <ContentMultiDropdown
                values={formatFilters}
                onChange={setFormatFilters}
                options={formatOptions}
                placeholder="Формат"
                width={76}
              />
              <ContentMultiDropdown
                values={statusFilters}
                onChange={setStatusFilters}
                options={statusOptions}
                placeholder="Статус"
                width={76}
              />
              {hasFilters && (
                <button
                  onClick={() => { setTypeFilters([]); setFormatFilters([]); setStatusFilters([]); }}
                  className="text-[10px] text-muted-foreground bg-transparent border-none cursor-pointer underline hover:text-foreground transition-colors shrink-0"
                >
                  ✕
                </button>
              )}
              <span className="ml-auto text-[11px] leading-none text-muted-foreground shrink-0">
                {filtered.length} из {products.length}
              </span>
            </div>

            {/* Product list */}
            {grouped.length === 0 ? (
              <div className="text-center py-16">
                <div className="text-[40px] mb-3">📦</div>
                <div className="text-[15px] font-semibold text-foreground mb-1">Создайте первый продукт</div>
                <div className="text-[13px] text-muted-foreground mb-4 max-w-xs mx-auto">Лид-магнит, трипвайер, флагман — добавьте продукт, чтобы начать строить воронку</div>
                <button
                  onClick={() => openProduct()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground text-sm font-semibold rounded-[7px] hover:bg-primary/90 transition-colors border-none cursor-pointer"
                >
                  + Создать продукт
                </button>
              </div>
            ) : (
              grouped.map((g) => (
                <div key={g.date}>
                  <div className="flex items-center gap-3 pt-3 pb-1.5">
                    <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{g.label}</span>
                    <div className="flex-1 h-px bg-border" />
                    <span className="text-[12px] text-muted-foreground">{g.items.length}</span>
                  </div>
                  <div className="flex flex-col gap-0.5 mb-0.5">
                    {g.items.map((p) => (
                      <div key={p.id} className="flex items-center gap-1"><div className="flex-1 min-w-0"><ProductCard product={p} onOpen={openProduct} productTypes={productTypes} /></div>{<a className="text-xs text-primary py-3" href={"/home?product="+p.id+"#results"}>Итоги ↗</a>}</div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </main>
        </div>

        <MobileNav />
      </div>

      {/* Modals */}
      {showCreate && (
        <CreateProductModal
          onClose={closeProduct}
          onCreate={handleCreate}
          formats={formats}
          onAddFormat={handleAddFormat}
          onDeleteFormat={handleDeleteFormat}
          productTypes={productTypes}
          onAddProductType={addProductType}
          onDeleteProductType={deleteProductType}
        />
      )}
      {editing && (
        <EditProductModal
          key={editing.id}
          product={editing}
          onClose={closeProduct}
          onSave={handleSave}
          formats={formats}
          onAddFormat={handleAddFormat}
          onDeleteFormat={handleDeleteFormat}
          productTypes={productTypes}
          onAddProductType={addProductType}
          onDeleteProductType={deleteProductType}
        />
      )}
    </SidebarProvider>
  );
};

export default Products;
