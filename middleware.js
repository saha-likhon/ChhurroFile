// Hidden ops route: the real path comes from an environment variable, so it
// is not present in the public source or linked anywhere on the website.
export const config={matcher:['/((?!assets/|favicon\.ico|robots\.txt|sitemap\.xml|.*\..*).*)']};
export default function middleware(req){
  const url=new URL(req.url);
  const route=process.env.CF_ADMIN_ROUTE;
  if(route&&url.pathname===route){
    const dest=new URL('/api/relay',url.origin);
    dest.searchParams.set('ops',process.env.CF_ADMIN_ROUTE_TOKEN||'');
    return new Response(null,{headers:{'x-middleware-rewrite':dest.toString()}});
  }
  if(url.pathname==='/admin')return new Response('Not found',{status:404});
}
