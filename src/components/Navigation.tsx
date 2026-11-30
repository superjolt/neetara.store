import { Home, Store, Info, CalendarDays, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import { useCart } from "@/lib/cart";

const Navigation = () => {
  const { items } = useCart();
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/90 backdrop-blur-sm border-b border-border">
      <div className="container mx-auto px-4 py-3">
        <div className="flex justify-center gap-8 md:gap-16">
          <Link to="/" className="flex flex-col items-center gap-1 group transition-all hover:scale-105">
            <div className="p-2 rounded-lg bg-secondary group-hover:bg-accent transition-colors">
              <Home className="w-5 h-5 text-foreground" />
            </div>
            <span className="text-sm font-medium text-foreground">Home</span>
          </Link>
          
          <Link to="/items" className="flex flex-col items-center gap-1 group transition-all hover:scale-105">
            <div className="p-2 rounded-lg bg-secondary group-hover:bg-accent transition-colors">
              <Store className="w-5 h-5 text-foreground" />
            </div>
            <span className="text-sm font-medium text-foreground">Items</span>
          </Link>
          
          <Link to="/events" className="flex flex-col items-center gap-1 group transition-all hover:scale-105">
            <div className="p-2 rounded-lg bg-secondary group-hover:bg-accent transition-colors">
              <CalendarDays className="w-5 h-5 text-foreground" />
            </div>
            <span className="text-sm font-medium text-foreground">Events</span>
          </Link>
          
          <Link to="/about" className="flex flex-col items-center gap-1 group transition-all hover:scale-105">
            <div className="p-2 rounded-lg bg-secondary group-hover:bg-accent transition-colors">
              <Info className="w-5 h-5 text-foreground" />
            </div>
            <span className="text-sm font-medium text-foreground">About</span>
          </Link>
          <Link to="/cart" className="flex flex-col items-center gap-1 group transition-all hover:scale-105" aria-label={`Bag, ${count} items`}>
            <div className="relative p-2 rounded-lg bg-secondary group-hover:bg-accent transition-colors">
              <ShoppingBag className="w-5 h-5 text-foreground" />
              {count > 0 && <span className="absolute -right-2 -top-2 min-w-5 h-5 px-1 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center">{count}</span>}
            </div>
            <span className="text-sm font-medium text-foreground">Bag</span>
          </Link>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
