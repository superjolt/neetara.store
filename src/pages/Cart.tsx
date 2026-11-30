import { useEffect } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, Minus, Plus, Trash2 } from "lucide-react";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";

const Cart = () => {
  const { items, setQuantity, remove } = useCart();
  const total = items.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  useEffect(() => { document.title = "Your Bag | Neetara"; }, []);
  const message = encodeURIComponent(`Hello! I'd like to enquire about these items:\n${items.map(({ product, quantity }) => `• ${product.name} × ${quantity} — ₹${(product.price * quantity).toLocaleString("en-IN")}`).join("\n")}\nTotal: ₹${total.toLocaleString("en-IN")}`);
  return <div className="min-h-screen bg-background"><Navigation /><main className="container mx-auto max-w-3xl px-4 pt-28 pb-16">
    <h1 className="text-3xl font-bold mb-8">Your bag</h1>
    {!items.length ? <div className="text-center rounded-2xl bg-card p-10"><p className="text-muted-foreground mb-5">Your bag is empty.</p><Button asChild><Link to="/items">Explore the collection</Link></Button></div> : <>
      <div className="space-y-4">{items.map(({ product, quantity }) => <article key={product.id} className="flex gap-4 items-center rounded-xl bg-card p-4">
        <img src={product.image || "/placeholder.svg"} alt={product.name} className="w-20 h-20 rounded-lg object-cover bg-muted" />
        <div className="min-w-0 flex-1"><Link to={`/items/${product.id}`} className="font-semibold hover:underline">{product.name}</Link><p className="text-primary font-semibold">₹{product.price.toLocaleString("en-IN")}</p><div className="flex items-center gap-3 mt-2"><button aria-label={`Decrease ${product.name} quantity`} onClick={() => setQuantity(product.id, quantity - 1)}><Minus size={16}/></button><span>{quantity}</span><button aria-label={`Increase ${product.name} quantity`} onClick={() => setQuantity(product.id, quantity + 1)}><Plus size={16}/></button></div></div>
        <button aria-label={`Remove ${product.name}`} onClick={() => remove(product.id)} className="p-2 text-muted-foreground hover:text-destructive"><Trash2 size={18}/></button>
      </article>)}</div>
      <div className="flex justify-between text-lg font-bold border-t border-border mt-6 pt-5"><span>Subtotal</span><span>₹{total.toLocaleString("en-IN")}</span></div>
      <a href={`https://wa.me/918138923395?text=${message}`} target="_blank" rel="noopener noreferrer" className="block mt-6"><Button size="lg" className="w-full gap-2"><MessageCircle/> Enquire via WhatsApp</Button></a>
    </>}
  </main></div>;
};
export default Cart;
