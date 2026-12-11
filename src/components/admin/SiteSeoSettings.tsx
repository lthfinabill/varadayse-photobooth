useEffect(() => {
    supabase
      .from('app_settings')
      .select('site_title, favicon_url, meta_description, meta_keywords, og_image_url')
      .eq('id', 1)
      .single()
      .then(({ data }) => {
        if (data) {
          setForm({
            siteTitle: data.site_title,
            faviconUrl: data.favicon_url,
            metaDescription: data.meta_description,
            metaKeywords: data.meta_keywords,
            ogImageUrl: data.og_image_url,
          });
        }
      });
  }, []);
